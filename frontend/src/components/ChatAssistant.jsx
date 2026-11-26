import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { askAssistant } from '../api/assistant.api';

const GREETING = {
  role: 'assistant',
  text: "Hi! I'm the SafeSwap Assistant. I can help with listing, buying, payments, safe meetups and your account. What would you like to know?",
  greeting: true,
};

const SUGGESTIONS = [
  'How do I buy?',
  'How do I sell?',
  'How do payments work?',
  'How do I install the app?',
  'Who built SafeSwap?',
];

const STORAGE_KEY = 'sw_assistant_chat';
const MAX_LEN = 500;

function loadSaved() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length) return arr;
    }
  } catch (e) {
    // storage unavailable, start fresh
  }
  return [GREETING];
}

export default function ChatAssistant() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(loadSaved);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  // On the chat page the send box sits at the bottom, so lift the bubble above it
  const bubbleBottom = pathname.startsWith('/chat') ? 88 : 16;
  const panelBottom = bubbleBottom + 72;

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    } catch (e) {
      // ignore
    }
  }, [messages]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, loading, open]);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      inputRef.current?.focus();
    }
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  async function send(text) {
    const message = (text ?? input).trim();
    if (!message || loading) return;

    const history = messages
      .filter((m) => !m.greeting && !m.error)
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, { role: 'user', text: message }]);
    setInput('');
    setLoading(true);

    try {
      const res = await askAssistant(message, history);
      setMessages((prev) => [...prev, { role: 'assistant', text: res.data.reply }]);
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        'Sorry, I could not reach the server. Please check your connection and try again.';
      setMessages((prev) => [...prev, { role: 'assistant', text: msg, error: true }]);
    } finally {
      setLoading(false);
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }

  function newChat() {
    setMessages([GREETING]);
    setInput('');
  }

  return (
    <>
      <style>{`
        button.swa-bubble {
          position: fixed; right: 16px; width: 56px; height: 56px; min-width: 0; padding: 0;
          border: none; border-radius: 50%; background: var(--color-primary); color: #fff;
          display: flex; align-items: center; justify-content: center; align-self: auto;
          cursor: pointer; box-shadow: 0 6px 20px rgba(0,0,0,0.25); z-index: 900;
        }
        button.swa-bubble:hover { background: var(--color-primary-dark); color: #fff; }

        .swa-panel {
          position: fixed; right: 16px; width: 380px; max-width: calc(100vw - 32px);
          height: 520px; max-height: calc(100dvh - 170px);
          display: flex; flex-direction: column; box-sizing: border-box;
          background: var(--color-card); border: 1px solid var(--color-border);
          border-radius: 16px; box-shadow: 0 12px 40px rgba(0,0,0,0.25);
          overflow: hidden; z-index: 901;
        }
        .swa-head {
          display: flex; align-items: center; gap: 10px; padding: 12px 12px 12px 14px;
          background: var(--color-primary); color: #fff; flex-shrink: 0;
        }
        .swa-logo {
          width: 34px; height: 34px; border-radius: 50%; background: #fff; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
        }
        .swa-logo img { width: 22px; height: 22px; display: block; }
        .swa-title { font-size: 15px; font-weight: 700; line-height: 1.2; }
        .swa-sub { font-size: 12px; opacity: 0.85; }
        button.swa-hbtn {
          min-width: 0; width: auto; height: 32px; padding: 0 8px; margin: 0; align-self: auto;
          border: none; border-radius: 8px; background: transparent; color: #fff;
          font-size: 13px; font-weight: 600; cursor: pointer;
        }
        button.swa-hbtn:hover { background: rgba(255,255,255,0.18); color: #fff; }

        .swa-list {
          flex: 1; overflow-y: auto; padding: 12px; display: flex; flex-direction: column;
          gap: 8px; background: var(--color-card); overscroll-behavior: contain;
        }
        .swa-msg {
          max-width: 85%; padding: 9px 12px; border-radius: 14px; font-size: 14px;
          line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere;
        }
        .swa-msg.bot {
          align-self: flex-start; background: var(--color-surface); color: var(--color-ink);
          border-bottom-left-radius: 4px;
        }
        .swa-msg.user {
          align-self: flex-end; background: var(--color-primary); color: #fff;
          border-bottom-right-radius: 4px;
        }
        .swa-msg.err { color: var(--color-warning); }

        .swa-dots i {
          display: inline-block; width: 6px; height: 6px; margin: 0 2px; border-radius: 50%;
          background: var(--color-muted); animation: swa-blink 1.2s infinite ease-in-out;
        }
        .swa-dots i:nth-child(2) { animation-delay: 0.2s; }
        .swa-dots i:nth-child(3) { animation-delay: 0.4s; }
        @keyframes swa-blink { 0%, 80%, 100% { opacity: 0.25; } 40% { opacity: 1; } }

        .swa-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
        button.swa-chip {
          min-width: 0; width: auto; height: auto; margin: 0; padding: 6px 10px; align-self: auto;
          border: 1px solid var(--color-border); border-radius: 999px;
          background: var(--color-card); color: var(--color-ink);
          font-size: 13px; font-weight: 500; cursor: pointer;
        }
        button.swa-chip:hover { border-color: var(--color-teal); color: var(--color-teal); background: var(--color-card); }

        .swa-inputrow {
          display: flex; align-items: center; gap: 8px; padding: 10px 12px;
          border-top: 1px solid var(--color-border); background: var(--color-card); flex-shrink: 0;
        }
        input.swa-input {
          flex: 1; min-width: 0; width: auto; box-sizing: border-box; height: 40px; margin: 0;
          padding: 0 14px; border: 1px solid var(--color-border); border-radius: 20px;
          background: var(--color-surface); color: var(--color-ink); font-size: 16px; outline: none;
        }
        input.swa-input:focus { border-color: var(--color-teal); }
        button.swa-send {
          width: 40px; height: 40px; min-width: 0; padding: 0; margin: 0; flex-shrink: 0;
          align-self: auto; border: none; border-radius: 50%;
          background: var(--color-primary); color: #fff; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
        }
        button.swa-send:hover { background: var(--color-primary-dark); color: #fff; }
        button.swa-send:disabled { opacity: 0.5; cursor: default; }

        .swa-foot {
          padding: 0 12px 10px; font-size: 12px; text-align: center;
          color: var(--color-muted); background: var(--color-card); flex-shrink: 0;
        }
        .swa-foot a { color: var(--color-teal); font-weight: 600; }
      `}</style>

      {open && (
        <div className="swa-panel" role="dialog" aria-label="SafeSwap Assistant" style={{ bottom: panelBottom }}>
          <div className="swa-head">
            <span className="swa-logo">
              <img src="/logo-icon.svg" alt="" />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="swa-title">SafeSwap Assistant</div>
              <div className="swa-sub">Ask me about SafeSwap</div>
            </div>
            <button type="button" className="swa-hbtn" onClick={newChat}>
              New chat
            </button>
            <button type="button" className="swa-hbtn" onClick={() => setOpen(false)} aria-label="Close assistant">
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
              </div>
            ))}

            {messages.length <= 1 && !loading && (
              <div className="swa-chips">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" className="swa-chip" onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="swa-msg bot" aria-label="Assistant is typing">
                <span className="swa-dots">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            )}
          </div>

          <div className="swa-inputrow">
            <input
              ref={inputRef}
              className="swa-input"
              type="text"
              value={input}
              maxLength={MAX_LEN}
              placeholder="Ask about SafeSwap..."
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
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m22 2-7 20-4-9-9-4 20-7z" />
                <path d="M22 2 11 13" />
              </svg>
            </button>
          </div>

          <div className="swa-foot">
            Need more help? <Link to="/support" onClick={() => setOpen(false)}>Visit Support</Link>
          </div>
        </div>
      )}

      <button
        type="button"
        className="swa-bubble"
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