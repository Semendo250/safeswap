import { createContext, useState, useEffect, useRef } from 'react';
import socket from '../socket';
import api from '../api/axios';
import { requestPushToken, getNotificationPermission } from '../firebase';
import { registerPushToken, removePushToken } from '../api/notifications.api';

export const AuthContext = createContext(null);

const PUSH_TOKEN_KEY = 'safeswap_push_token';
const USER_KEY = 'safeswap_user';
const REVOKED_KEY = 'safeswap_admin_revoked';

// The two answers the server gives when someone is not (or no longer) an admin
const ADMIN_REQUIRED = 'Admin access required';
const ROLE_NOT_SET = 'Your admin role is not set. Ask the owner to assign one.';

function readSavedPushToken() {
  try {
    return localStorage.getItem(PUSH_TOKEN_KEY);
  } catch (err) {
    return null;
  }
}

function savePushToken(value) {
  try {
    if (value) localStorage.setItem(PUSH_TOKEN_KEY, value);
    else localStorage.removeItem(PUSH_TOKEN_KEY);
  } catch (err) {
    // storage blocked, push still works for this session
  }
}

// The last known profile, so the app opens straight away instead of waiting for the server
function readCachedUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    return null;
  }
}

function saveCachedUser(value) {
  try {
    if (value) localStorage.setItem(USER_KEY, JSON.stringify(value));
    else localStorage.removeItem(USER_KEY);
  } catch (err) {
    // storage blocked, the profile is just fetched again next time
  }
}

// Remembers that this person used to be an admin and lost the access, so the "access removed"
// message still shows after a page refresh
function readRevoked() {
  try {
    return localStorage.getItem(REVOKED_KEY) === '1';
  } catch (err) {
    return false;
  }
}

function saveRevoked(flag) {
  try {
    if (flag) localStorage.setItem(REVOKED_KEY, '1');
    else localStorage.removeItem(REVOKED_KEY);
  } catch (err) {
    // storage blocked, the message just will not survive a refresh
  }
}

// Attach the saved login token immediately, when the app loads. Without this, pages that
// fetch data as soon as they open (Admin, Profile, Inbox) send their request before
// AuthProvider's effect runs, and fail with 401 after a refresh.
const savedToken = localStorage.getItem('token');
if (savedToken) {
  api.defaults.headers.common['Authorization'] = `Bearer ${savedToken}`;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (savedToken ? readCachedUser() : null));
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  // Only wait for the server when there is a login to check and no saved profile to show meanwhile
  const [loading, setLoading] = useState(() => !!savedToken && !readCachedUser());
  const [pushToken, setPushToken] = useState(readSavedPushToken);
  const [accessRevoked, setAccessRevoked] = useState(() => (savedToken ? readRevoked() : false));

  const userRef = useRef(user);
  userRef.current = user;
  const checkingRef = useRef(false);

  // Takes the fresh profile from the server. Someone who was an admin and no longer is has had
  // their access removed: remember that, so the admin pages show a clear message.
  function applyFreshUser(next) {
    const prev = userRef.current;
    if (next && next.role === 'admin') {
      setAccessRevoked(false);
      saveRevoked(false);
    } else if (prev && prev.role === 'admin') {
      setAccessRevoked(true);
      saveRevoked(true);
    }
    setUser(next);
  }

  useEffect(() => {
    if (token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      socket.connect();
      api.get('/auth/me')
        .then((res) => applyFreshUser(res.data))
        .catch((err) => {
          const status = err.response && err.response.status;
          // Only an answer of "not logged in" ends the session. A sleeping server or a bad
          // connection must not log people out.
          if (status === 401 || status === 403) {
            localStorage.removeItem('token');
            delete api.defaults.headers.common['Authorization'];
            setUser(null);
            setToken(null);
          }
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
    return () => socket.disconnect();
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  // When an admin page request is refused because the person is no longer an admin (or has no
  // role), ask the server who they are now. One check at a time, even if many requests fail together.
  useEffect(() => {
    const id = api.interceptors.response.use(
      (res) => res,
      (err) => {
        const status = err.response && err.response.status;
        const url = String((err.config && err.config.url) || '');
        const message = err.response && err.response.data && err.response.data.error;
        const lostAccess = status === 403 && url.includes('/admin') && (message === ADMIN_REQUIRED || message === ROLE_NOT_SET);
        if (lostAccess && !checkingRef.current) {
          checkingRef.current = true;
          api.get('/auth/me')
            .then((res) => applyFreshUser(res.data))
            .catch(() => {})
            .finally(() => {
              checkingRef.current = false;
            });
        }
        return Promise.reject(err);
      }
    );
    return () => api.interceptors.response.eject(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the saved profile in step with the logged-in user (and clear it on logout)
  useEffect(() => {
    saveCachedUser(user);
  }, [user]);

  // Tell the server which user this socket belongs to, for online/offline status.
  // Re-registers on every reconnect too (e.g. after the free-tier server sleeps and wakes)
  useEffect(() => {
    if (!user) return;
    function doRegister() {
      socket.emit('register', user.id);
    }
    doRegister();
    socket.on('connect', doRegister);
    return () => socket.off('connect', doRegister);
  }, [user]);

  // Silent push registration after login: if the person has already allowed notifications,
  // register this device's token. This never shows a permission prompt. The prompt is shown
  // from the "Turn on notifications" button in the bell (see enablePush below), because
  // phones ignore prompts that don't come from a tap.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    requestPushToken().then((t) => {
      if (cancelled || !t) return;
      savePushToken(t);
      setPushToken(t);
      registerPushToken(t).catch(() => {});
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Called from a button tap: asks for permission, then registers the device.
  // Returns the resulting permission: 'granted' | 'denied' | 'default' | 'unsupported'
  async function enablePush() {
    const t = await requestPushToken({ prompt: true });
    if (t) {
      savePushToken(t);
      setPushToken(t);
      registerPushToken(t).catch(() => {});
    }
    return getNotificationPermission();
  }

  function login(userData, jwt) {
    setAccessRevoked(false);
    saveRevoked(false);
    setUser(userData);
    setToken(jwt);
    localStorage.setItem('token', jwt);
    api.defaults.headers.common['Authorization'] = `Bearer ${jwt}`;
  }

  function logout() {
    // Use the saved copy too, so logging out after a page refresh still unregisters this device
    const deviceToken = pushToken || readSavedPushToken();
    if (deviceToken) {
      removePushToken(deviceToken).catch(() => {});
    }
    savePushToken(null);
    setPushToken(null);

    setAccessRevoked(false);
    saveRevoked(false);
    setUser(null);
    setToken(null);
    localStorage.removeItem('token');
    delete api.defaults.headers.common['Authorization'];
    socket.disconnect();
  }

  // True when the logged-in admin's role includes this permission. The permissions list comes
  // from the server, built from the same map the API enforces. Hiding things here is only
  // for tidiness: the server is what actually blocks.
  function hasPermission(permission) {
    if (!user || user.role !== 'admin') return false;
    const list = Array.isArray(user.permissions) ? user.permissions : [];
    return list.includes('*') || list.includes(permission);
  }

  // Merge new fields into the logged-in user (used after editing the profile)
  function updateUser(patch) {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }

  return (
    <AuthContext.Provider
      value={{ user, token, login, logout, updateUser, enablePush, loading, hasPermission, accessRevoked }}
    >
      {children}
    </AuthContext.Provider>
  );
}