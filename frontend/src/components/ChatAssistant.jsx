import { useContext, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { useT } from '../i18n/LanguageContext';
import { askAssistant } from '../api/assistant.api';

const GREETING = {
  role: 'assistant',
  text: "Hi! I'm the SafeSwap Assistant. I can help with listing, buying, payments, safe meetups and your account. What would you like to know?",
  greeting: true,
};

const GREETING_SW = {
  role: 'assistant',
  text: 'Habari! Mimi ni Msaidizi wa SafeSwap. Naweza kukusaidia kuweka bidhaa, kununua, malipo, maeneo salama ya kukutana na akaunti yako. Ungependa kujua nini?',
  greeting: true,
};

const ROLE_LABELS = { owner: 'Owner', moderator: 'Moderator', finance: 'Finance', support: 'Support' };

// The admin greeting names the admin's role, so it is clear what the assistant will show them
function adminGreeting(user) {
  const role = user && user.adminRole;
  const label = role ? ROLE_LABELS[role] || role.charAt(0).toUpperCase() + role.slice(1) : '';
  return {
    role: 'assistant',
    text: `Hi admin! I'm the SafeSwap Assistant in admin mode.${
      label ? ` You are signed in with the ${label} role, so I only show what that role can see.` : ''
    } Ask what needs your attention, ask "what is my role?", paste an ID to look it up, or have me draft a reply. I can only read and suggest. You take the actions.`,
    greeting: true,
  };
}

const SUGGESTIONS = [
  'How do I buy?',
  'How do I sell?',
  'How do payments work?',
  'How do I install the app?',
  'Who built SafeSwap?',
];

const SUGGESTIONS_SW = [
  'Ninanunuaje?',
  'Ninauzaje?',
  'Malipo yanafanyaje kazi?',
  'Ninapakuaje programu?',
  'Nani alitengeneza SafeSwap?',
];

// Admin shortcuts. perms = the permissions that unlock a shortcut (any one is enough).
// No perms means every admin sees it. The server checks the same permissions again when a
// shortcut is sent, so a hidden shortcut can never be used to get around a role.
const ADMIN_SHORTCUTS = [
  { text: 'What needs my attention?', perms: [] },
  { text: 'What is my role?', perms: [] },
  { text: 'Money overview', perms: ['finance.view', 'payments.view'] },
  { text: 'Flagged queue', perms: ['flagged.manage'] },
  { text: 'Complaints waiting for me', perms: ['complaints.manage'] },
  { text: 'Verifications waiting', perms: ['verification.manage'] },
  { text: 'Open reports', perms: ['reports.manage'] },
  { text: 'Held payments', perms: ['finance.view', 'payments.view'] },
  { text: 'Payouts to send', perms: ['finance.view'] },
  { text: 'Draft a reply to a complaint', perms: ['complaints.manage'] },
  { text: 'Draft a broadcast announcement', perms: ['broadcast.manage'] },
];
const MAX_CHIPS = 8;

const KEY_USER = 'sw_assistant_chat';
const KEY_ADMIN = 'sw_assistant_chat_admin';
const MAX_LEN = 500;

function loadSaved(isAdmin, user) {
  try {
    const raw = sessionStorage.getItem(isAdmin ? KEY_ADMIN : KEY_USER);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length) return arr;
    }
  } catch (e) {
    // storage unavailable, start fresh
  }
  return [isAdmin ? adminGreeting(user) : GREETING];
}

function isPhoneScreen() {
  return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(max-width: 767px)').matches;
}
function CopyBtn({ text }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      // older browsers or blocked clipboard: use a hidden text box instead
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch (e2) {
        // ignore
      }
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button type="button" className="swa-copy" onClick={copy} aria-label="Copy response">
      {copied ? (
        <>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m5 12 5 5 9-10" />
          </svg>
          Copied
        </>
      ) : (
        <>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="9" y="9" width="11" height="11" rx="2" />
            <path d="M5 15V5a2 2 0 0 1 2-2h10" />
          </svg>
          Copy
        </>
      )}
    </button>
  );
}

export default function ChatAssistant() {
  const { pathname } = useLocation();
  const { user, hasPermission } = useContext(AuthContext);
  const isAdmin = user?.role === 'admin';
  const adminRole = isAdmin ? user?.adminRole || '' : '';
  const { lang, t } = useT();
  const storageKey = isAdmin ? KEY_ADMIN : KEY_USER;

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(() => loadSaved(isAdmin, user));
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const panelRef = useRef(null);
  const prevAdmin = useRef(isAdmin);
  const prevRole = useRef(adminRole);

  // On the chat page the send box sits at the bottom, so lift the bubble above it
  const onChatPage = pathname.startsWith('/chat');
  const bubbleBottom = onChatPage || pathname.startsWith('/messages') ? 88 : 16;

  // Close the panel when moving to another page
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Logging in or out as admin, or an admin's role changing, starts a fresh chat.
  // The admin chat is wiped on leaving, so one role's answers never carry over to another.
  useEffect(() => {
    if (prevAdmin.current === isAdmin && prevRole.current === adminRole) return;
    if (prevAdmin.current) {
      try {
        sessionStorage.removeItem(KEY_ADMIN);
      } catch (e) {
        // ignore
      }
    }
    prevAdmin.current = isAdmin;
    prevRole.current = adminRole;
    setMessages(loadSaved(isAdmin, user));
    setInput('');
  }, [isAdmin, adminRole]); // eslint-disable-line react-hooks/exhaustive-deps

  // An untouched greeting follows the chosen language
  useEffect(() => {
    setMessages((prev) =>
      prev.length <= 1 && prev[0] && prev[0].greeting
        ? [isAdmin ? adminGreeting(user) : lang === 'sw' ? GREETING_SW : GREETING]
        : prev
    );
  }, [lang, isAdmin, adminRole]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-30)));
    } catch (e) {
      // ignore
    }
  }, [messages]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, loading, open]);

  // Escape closes. On phones the page behind is locked while the chat is open.
  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', onKey);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.classList.add('swa-open');
    if (!isPhoneScreen() && window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      inputRef.current?.focus();
    }

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      document.body.classList.remove('swa-open');
    };
  }, [open]);

  // Phones: keep the panel above the on-screen keyboard
  useEffect(() => {
    if (!open) return undefined;
    const vv = window.visualViewport;
    const el = panelRef.current;
    if (!vv || !el) return undefined;

    function update() {
      el.style.setProperty('--swa-vh', `${vv.height}px`);
      el.style.setProperty('--swa-top', `${vv.offsetTop}px`);
      if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
    }
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [open]);

  async function send(text) {
    const message = (text ?? input).trim();
    if (!message || loading) return;

    // Database lookups (source "data") are never sent back to the AI as history
    const history = messages
      .filter((m) => !m.greeting && !m.error && m.source !== 'data')
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, { role: 'user', text: message }]);
    setInput('');
    setLoading(true);

    try {
      const res = await askAssistant(message, history, lang);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.data.reply, links: res.data.links || [], source: res.data.source },
      ]);
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        'Sorry, I could not reach the server. Please check your connection and try again.';
      setMessages((prev) => [...prev, { role: 'assistant', text: msg, error: true, retryText: message }]);
    } finally {
      setLoading(false);
    }
  }

  // Removes the failed attempt (the error bubble and the question before it) and sends the question again
  function retry(text) {
    if (loading) return;
    setMessages((prev) => {
      const i = prev.length - 1;
      if (i >= 1 && prev[i].error && prev[i - 1].role === 'user') return prev.slice(0, i - 1);
      return prev;
    });
    send(text);
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }

  function newChat() {
    setMessages([isAdmin ? adminGreeting(user) : lang === 'sw' ? GREETING_SW : GREETING]);
    setInput('');
  }

  // Admins only get the shortcuts their role can use
  const adminChips = ADMIN_SHORTCUTS.filter(
    (s) => s.perms.length === 0 || s.perms.some((p) => hasPermission(p))
  )
    .slice(0, MAX_CHIPS)
    .map((s) => s.text);
  const chips = isAdmin ? adminChips : lang === 'sw' ? SUGGESTIONS_SW : SUGGESTIONS;

  return (
    <>
      <style>{`
        /* ---------- floating bubble ---------- */
        button.swa-bubble {
          position: fixed; right: 16px; width: 56px; height: 56px; min-width: 0; padding: 0;
          border: none; border-radius: 50%; background: var(--color-primary); color: #fff;
          display: flex; align-items: center; justify-content: center; align-self: auto;
          cursor: pointer; box-shadow: 0 6px 20px rgba(0,0,0,0.3); z-index: 900;
        }
        button.swa-bubble:hover { background: var(--color-primary-dark); color: #fff; }

        /* ---------- dimmed backdrop (phones only) ---------- */
        .swa-backdrop {
          position: fixed; inset: 0; z-index: 1999;
          background: rgba(0, 0, 0, 0.35);
          -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
          animation: swa-fade 0.2s ease-out;
        }
        @keyframes swa-fade { from { opacity: 0; } to { opacity: 1; } }
        /* the install popup would sit above the blur, so hide it while the chat is open */
        body.swa-open .swi-card { display: none; }

        /* ---------- panel: floating card on desktop ---------- */
        .swa-panel {
          position: fixed; right: 16px; top: 68px;
          width: 400px; max-width: calc(100vw - 32px);
          height: 560px; max-height: calc(100dvh - 84px);
          display: flex; flex-direction: column; box-sizing: border-box;
          background: var(--color-card); border: 1px solid var(--color-border);
          border-radius: 18px; box-shadow: 0 16px 48px rgba(0,0,0,0.35);
          overflow: hidden; z-index: 2000;
          animation: swa-drop 0.22s ease-out;
        }
        @keyframes swa-drop { from { transform: translateY(-14px); opacity: 0; } to { transform: none; opacity: 1; } }

        .swa-copyrow { margin-top: 8px; padding-top: 6px; border-top: 1px solid var(--color-border); }
        button.swa-copy {
          display: inline-flex; align-items: center; gap: 5px; min-width: 0; width: auto; height: auto;
          margin: 0; padding: 4px 10px; align-self: auto; border: 1px solid var(--color-border);
          border-radius: 999px; background: var(--color-surface); color: var(--color-muted);
          font-size: 12px; font-weight: 600; cursor: pointer;
        }
        button.swa-copy:hover { border-color: var(--color-teal); color: var(--color-teal); background: var(--color-surface); }

        .swa-head {
          display: flex; align-items: center; gap: 10px; padding: 12px 10px 12px 14px;
          background: var(--color-primary); color: #fff; flex-shrink: 0;
        }
        .swa-logo {
          width: 36px; height: 36px; border-radius: 50%; background: #fff; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
        }
        .swa-logo img { width: 24px; height: 24px; display: block; }
        .swa-title { font-size: 16px; font-weight: 700; line-height: 1.2; display: flex; align-items: center; gap: 6px; }
        .swa-sub { display: flex; align-items: center; gap: 5px; font-size: 12px; opacity: 0.9; }
        .swa-sub i { width: 7px; height: 7px; border-radius: 50%; background: #4ade80; display: inline-block; }
        .swa-adminTag {
          font-size: 10px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase;
          padding: 2px 6px; border-radius: 999px; background: #fff; color: var(--color-primary);
        }
        button.swa-hbtn {
          min-width: 0; width: auto; height: 34px; padding: 0 10px; margin: 0; align-self: auto;
          border: 1px solid rgba(255,255,255,0.45); border-radius: 999px; background: transparent; color: #fff;
          font-size: 13px; font-weight: 600; cursor: pointer;
        }
        button.swa-hbtn:hover { background: rgba(255,255,255,0.18); color: #fff; border-color: rgba(255,255,255,0.45); }
        button.swa-hbtn.icon { width: 34px; padding: 0; border: none; font-size: 18px; line-height: 1; }

        /* ---------- messages ---------- */
        .swa-list {
          flex: 1; min-height: 0; overflow-y: auto; padding: 14px 12px; display: flex; flex-direction: column;
          gap: 12px; background: var(--color-bg); overscroll-behavior: contain;
        }
        .swa-msg {
          max-width: 88%; padding: 10px 13px; border-radius: 16px; font-size: 15px;
          line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere;
        }
        .swa-msg.bot {
          align-self: flex-start; background: var(--color-card); color: var(--color-ink);
          border: 1px solid var(--color-border); border-bottom-left-radius: 4px;
        }
        .swa-msg.user {
          align-self: flex-end; background: var(--color-primary); color: #fff;
          border-bottom-right-radius: 4px;
        }
        .swa-msg.err { color: var(--color-warning); background: var(--color-warning-bg); border-color: transparent; }

        .swa-links { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
        a.swa-link {
          display: inline-block; padding: 6px 12px; border-radius: 999px; font-size: 13px; font-weight: 600;
          border: 1px solid var(--color-teal); color: var(--color-teal); background: var(--color-card);
          text-decoration: none; white-space: normal;
        }
        a.swa-link:hover { background: var(--color-teal); color: #fff; text-decoration: none; }

        .swa-dots i {
          display: inline-block; width: 7px; height: 7px; margin: 0 2px; border-radius: 50%;
          background: var(--color-muted); animation: swa-blink 1.2s infinite ease-in-out;
        }
        .swa-dots i:nth-child(2) { animation-delay: 0.2s; }
        .swa-dots i:nth-child(3) { animation-delay: 0.4s; }
        @keyframes swa-blink { 0%, 80%, 100% { opacity: 0.25; } 40% { opacity: 1; } }
        .swa-msg.swa-skel { width: 76%; display: flex; flex-direction: column; gap: 9px; padding: 14px; }
        .swa-sk {
          display: block; height: 10px; border-radius: 6px;
          background: linear-gradient(90deg, var(--color-border) 25%, var(--color-surface) 50%, var(--color-border) 75%);
          background-size: 200% 100%; animation: swa-shimmer 1.3s infinite linear;
        }
        @keyframes swa-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
        @media (prefers-reduced-motion: reduce) { .swa-sk { animation: none; } }

        .swa-chips { display: flex; flex-wrap: wrap; gap: 8px; }
        button.swa-chip {
          min-width: 0; width: auto; height: auto; margin: 0; padding: 8px 12px; align-self: auto;
          border: 1px solid var(--color-teal); border-radius: 999px;
          background: var(--color-card); color: var(--color-teal);
          font-size: 13.5px; font-weight: 600; cursor: pointer; text-align: left;
        }
        button.swa-chip:hover { background: var(--color-teal); color: #fff; border-color: var(--color-teal); }
        [data-theme="dark"] button.swa-chip:hover { color: #0e1518; }

        /* ---------- input ---------- */
        .swa-inputrow {
          display: flex; align-items: center; gap: 8px; padding: 10px 12px;
          border-top: 1px solid var(--color-border); background: var(--color-card); flex-shrink: 0;
        }
        input.swa-input {
          flex: 1; min-width: 0; width: auto; box-sizing: border-box; height: 44px; margin: 0;
          padding: 0 16px; border: 1px solid var(--color-border); border-radius: 22px;
          background: var(--color-surface); color: var(--color-ink); font-size: 16px; outline: none;
        }
        input.swa-input:focus { border-color: var(--color-teal); }
        button.swa-send {
          width: 44px; height: 44px; min-width: 0; padding: 0; margin: 0; flex-shrink: 0;
          align-self: auto; border: none; border-radius: 50%;
          background: var(--color-primary); color: #fff; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
        }
        button.swa-send:hover { background: var(--color-primary-dark); color: #fff; }
        button.swa-send:disabled { opacity: 0.45; cursor: default; }

        .swa-foot {
          padding: 0 12px 10px; font-size: 12.5px; text-align: center;
          color: var(--color-muted); background: var(--color-card); flex-shrink: 0;
        }
        .swa-foot a { color: var(--color-teal); font-weight: 600; }

        /* ---------- phones: bottom sheet ---------- */
        @media (max-width: 767px) {
          .swa-backdrop {
            background: rgba(0, 0, 0, 0.5);
            -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
          }
          .swa-panel {
            left: 0; right: 0; width: 100%; max-width: 100%;
            top: var(--swa-top, 0px); bottom: auto;
            height: var(--swa-vh, 100dvh); max-height: none;
            border-radius: 0; border: none;
            box-shadow: none;
            animation: swa-drop 0.22s ease-out;
          }
          .swa-head { padding-top: calc(12px + env(safe-area-inset-top, 0px)); }
          .swa-foot { padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px)); }
          /* the header already has a close button, so hide the bubble while the chat is open */
          button.swa-bubble.swa-open { display: none; }
          button.swa-bubble.swa-hide-sm { display: none; }
        }
      `}</style>

      {open && <div className="swa-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />}

      {open && (
        <div
          ref={panelRef}
          className="swa-panel"
          role="dialog"
          aria-label="SafeSwap Assistant"
        >
          <div className="swa-head">
            <span className="swa-logo">
              <img src="/logo-icon.svg" alt="" />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="swa-title">
                SafeSwap Assistant
                {isAdmin && <span className="swa-adminTag">Admin</span>}
              </div>
              <div className="swa-sub">
                <i />
                {isAdmin ? 'Read-only admin helper' : t('Ask me about SafeSwap')}
              </div>
            </div>
            <button type="button" className="swa-hbtn" onClick={newChat}>
              {t('New chat')}
            </button>
            <button type="button" className="swa-hbtn icon" onClick={() => setOpen(false)} aria-label="Close assistant">
              ✕
            </button>
          </div>

          <div className="swa-list" ref={listRef}>
            {messages.map((m, i) => (
              <div
                key={i}
                className={`swa-msg ${m.role === 'user' ? 'user' : 'bot'}${m.error ? ' err' : ''}`}
              >
                {m.text}
                {isAdmin && m.role === 'assistant' && !m.error && (
                  <div className="swa-copyrow">
                    <CopyBtn text={m.text} />
                  </div>
                )}
                {m.error && m.retryText && i === messages.length - 1 && !loading && (
                  <div className="swa-links">
                    <button type="button" className="swa-chip" onClick={() => retry(m.retryText)}>
                      ↻ Try again
                    </button>
                  </div>
                )}
                {m.links && m.links.length > 0 && (
                  <div className="swa-links">
                    {m.links.map((l) => (
                      <Link key={l.to + l.label} to={l.to} className="swa-link" onClick={() => setOpen(false)}>
                        {l.label} →
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {messages.length <= 1 && !loading && (
              <div className="swa-chips">
                {chips.map((s) => (
                  <button key={s} type="button" className="swa-chip" onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="swa-msg bot swa-skel" role="status" aria-label="Assistant is replying">
                <span className="swa-sk" style={{ width: '94%' }} />
                <span className="swa-sk" style={{ width: '80%' }} />
                <span className="swa-sk" style={{ width: '56%' }} />
              </div>
            )}
          </div>

          <div className="swa-inputrow">
            <input
              ref={inputRef}
              className="swa-input"
              type="search"
              name="swa-message"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="sentences"
              spellCheck="false"
              enterKeyHint="send"
              data-lpignore="true"
              data-form-type="other"
              value={input}
              maxLength={MAX_LEN}
              placeholder={isAdmin ? 'Ask, paste an ID, or request a draft...' : t('Ask about SafeSwap...')}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              aria-label="Type your question"
            />
            <button
              type="button"
              className="swa-send"
              onClick={() => send()}
              disabled={loading || !input.trim()}
              aria-label="Send message"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m22 2-7 20-4-9-9-4 20-7z" />
                <path d="M22 2 11 13" />
              </svg>
            </button>
          </div>

          <div className="swa-foot">
            {isAdmin ? (
              'Admin mode: I only read and suggest. You take the actions.'
            ) : (
              <>
                {t('Need more help?')} <Link to="/support" onClick={() => setOpen(false)}>{t('Visit Support')}</Link>
              </>
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        className={`swa-bubble${open ? ' swa-open' : ''}${onChatPage ? ' swa-hide-sm' : ''}`}
        style={{ bottom: bubbleBottom }}
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close SafeSwap Assistant' : 'Open SafeSwap Assistant'}
        aria-expanded={open}
      >
        {open ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        ) : (
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        )}
      </button>
    </>
  );
}