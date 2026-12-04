import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useT } from '../i18n/LanguageContext';

const DISMISS_KEY = 'sw_install_dismissed';

// The browser fires this event once, early. Catch it at load time so it is never missed.
let deferredPrompt = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    window.dispatchEvent(new Event('sw-install-ready'));
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    try {
      localStorage.setItem(DISMISS_KEY, 'installed');
    } catch (e) {
      // ignore
    }
    window.dispatchEvent(new Event('sw-install-done'));
  });
}

function isInstalled() {
  return (
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    window.navigator.standalone === true
  );
}

function isIos() {
  const ua = window.navigator.userAgent || '';
  return /iphone|ipad|ipod/i.test(ua) || (ua.includes('Mac') && window.navigator.maxTouchPoints > 1);
}

function wasDismissed() {
  try {
    return !!localStorage.getItem(DISMISS_KEY);
  } catch (e) {
    return false;
  }
}

// Shows once for first-time visitors who have not installed the app.
// To open it from anywhere else (for example an "Install app" link), run:
//   window.dispatchEvent(new Event('sw-show-install'))
export default function InstallPrompt() {
  const { t } = useT();
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState(null); // 'native' (Android / desktop) or 'ios'

  useEffect(() => {
    let timer = null;

    function check(force) {
      if (isInstalled()) return;
      if (!force && wasDismissed()) return;
      if (deferredPrompt) setMode('native');
      else if (isIos()) setMode('ios');
      else return;
      clearTimeout(timer);
      timer = setTimeout(() => setVisible(true), force ? 0 : 3000);
    }

    const onReady = () => check(false);
    const onForce = () => check(true);
    const onDone = () => setVisible(false);

    check(false);
    window.addEventListener('sw-install-ready', onReady);
    window.addEventListener('sw-show-install', onForce);
    window.addEventListener('sw-install-done', onDone);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('sw-install-ready', onReady);
      window.removeEventListener('sw-show-install', onForce);
      window.removeEventListener('sw-install-done', onDone);
    };
  }, []);

  function remember() {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch (e) {
      // ignore
    }
  }

  function dismiss() {
    setVisible(false);
    remember();
  }

  async function install() {
    if (!deferredPrompt) {
      dismiss();
      return;
    }
    const promptEvent = deferredPrompt;
    deferredPrompt = null;
    try {
      promptEvent.prompt();
      await promptEvent.userChoice;
    } catch (e) {
      // ignore
    }
    setVisible(false);
    remember();
  }

  if (!visible || pathname.startsWith('/admin') || pathname.startsWith('/chat')) return null;

  return (
    <>
      <style>{`
        .swi-card {
          position: fixed; right: 16px; bottom: 88px; width: calc(100vw - 32px); max-width: 380px;
          box-sizing: border-box; padding: 14px; z-index: 950;
          background: var(--color-card); color: var(--color-ink);
          border: 1px solid var(--color-border); border-radius: 16px;
          box-shadow: 0 12px 40px rgba(0,0,0,0.25); animation: swi-up 0.3s ease-out;
        }
        @keyframes swi-up { from { transform: translateY(16px); opacity: 0; } to { transform: none; opacity: 1; } }
        .swi-head { display: flex; align-items: flex-start; gap: 12px; }
        .swi-icon { width: 44px; height: 44px; border-radius: 10px; flex-shrink: 0; display: block; }
        .swi-title { font-size: 16px; font-weight: 700; color: var(--color-ink); }
        .swi-sub { margin-top: 2px; font-size: 13px; line-height: 1.4; color: var(--color-muted); }
        button.swi-x {
          min-width: 0; width: 28px; height: 28px; padding: 0; margin: -4px -4px 0 0; flex-shrink: 0;
          align-self: auto; border: none; border-radius: 6px; background: transparent;
          color: var(--color-muted); font-size: 16px; cursor: pointer;
        }
        button.swi-x:hover { background: var(--color-surface); color: var(--color-ink); }
        .swi-steps { margin: 12px 0 0; padding-left: 20px; font-size: 14px; line-height: 1.6; color: var(--color-ink); }
        .swi-actions { display: flex; gap: 10px; margin-top: 14px; }
        button.swi-btn {
          flex: 1; min-width: 0; width: auto; height: 40px; margin: 0; padding: 0 12px; align-self: auto;
          border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer;
        }
        button.swi-btn.ghost {
          border: 1px solid var(--color-border); background: var(--color-card); color: var(--color-ink);
        }
        button.swi-btn.ghost:hover { background: var(--color-surface); color: var(--color-ink); }
        button.swi-btn.primary { border: none; background: var(--color-primary); color: #fff; }
        button.swi-btn.primary:hover { background: var(--color-primary-dark); color: #fff; }
      `}</style>

      <div className="swi-card" role="dialog" aria-label={t('Install SafeSwap')}>
        <div className="swi-head">
          <img src="/icon-192.png" alt="" className="swi-icon" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="swi-title">{t('Install SafeSwap')}</div>
            <div className="swi-sub">
              {t('Open it like an app from your home screen, with faster loading and instant alerts.')}
            </div>
          </div>
          <button type="button" className="swi-x" onClick={dismiss} aria-label={t('Cancel')}>
            ✕
          </button>
        </div>

        {mode === 'ios' ? (
          <>
            <ol className="swi-steps">
              <li>{t('Open SafeSwap in')} <b>Safari</b>.</li>
              <li>{t('Tap the')} <b>{t('Share')}</b> {t('button at the bottom of the screen.')}</li>
              <li>{t('Scroll down and tap')} <b>{t('Add to Home Screen')}</b>.</li>
              <li>{t('Tap')} <b>{t('Add')}</b>.</li>
            </ol>
            <div className="swi-actions">
              <button type="button" className="swi-btn primary" onClick={dismiss}>
                {t('Got it')}
              </button>
            </div>
          </>
        ) : (
          <div className="swi-actions">
            <button type="button" className="swi-btn ghost" onClick={dismiss}>
              {t('Not now')}
            </button>
            <button type="button" className="swi-btn primary" onClick={install}>
              {t('Install')}
            </button>
          </div>
        )}
      </div>
    </>
  );
}