import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import jsQR from 'jsqr';
import {
  getHandoverStatus,
  createHandoverQr,
  scanHandover,
  confirmHandover,
  commentHandover,
} from '../api/handover.api';
import { useT } from '../i18n/LanguageContext';

function errMsg(err, t) {
  return !err.response
    ? t('Network error. Check your connection and try again.')
    : err.response.data?.error || t('Something went wrong. Please try again.');
}

const money = (n) => `KES ${Number(n || 0).toLocaleString()}`;

// ---------- camera scanner ----------
function Scanner({ onResult, onError }) {
  const { t } = useT();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    let stream;
    let raf;
    let stopped = false;

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        const video = videoRef.current;
        if (!video || stopped) return;
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        await video.play();

        const tick = () => {
          if (stopped) return;
          const canvas = canvasRef.current;
          if (video.readyState === video.HAVE_ENOUGH_DATA && canvas) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const found = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
            if (found && found.data) {
              stopped = true;
              onResult(found.data);
              return;
            }
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch (e) {
        onError(t('Could not open the camera. Allow camera access, or type the 6-digit code instead.'));
      }
    }
    start();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach((tr) => tr.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="hv-cam">
      <video ref={videoRef} muted playsInline />
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      <div className="hv-frame" />
    </div>
  );
}

// ---------- comment box ----------
function CommentBox({ completed, onSaved }) {
  const { t } = useT();
  const [mood, setMood] = useState(completed.myMood || '');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(!!completed.myMood);

  async function submit(e) {
    e.preventDefault();
    if (!mood) {
      setError(t('Choose how the handover went'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      await commentHandover(completed.id, mood, text.trim());
      setSaved(true);
      onSaved();
    } catch (err) {
      setError(errMsg(err, t));
    } finally {
      setBusy(false);
    }
  }

  if (saved) {
    return (
      <p className="hv-sub" style={{ marginTop: 10 }}>
        {t('Thanks, your comment was saved')}
        {completed.myMood ? ` (${completed.myMood === 'good' ? t('👍 Went well') : t('👎 There was a problem')})` : ''}.
      </p>
    );
  }

  return (
    <form onSubmit={submit} style={{ marginTop: 12 }}>
      <p className="hv-title" style={{ fontSize: 14 }}>{t('How did the handover go? (optional)')}</p>
      <div className="hv-moods">
        <button type="button" className={mood === 'good' ? 'hv-mood on' : 'hv-mood'} onClick={() => setMood('good')}>
          {t('👍 Went well')}
        </button>
        <button type="button" className={mood === 'bad' ? 'hv-mood on bad' : 'hv-mood'} onClick={() => setMood('bad')}>
          {t('👎 There was a problem')}
        </button>
      </div>
      <textarea
        rows={2}
        maxLength={300}
        placeholder={t('Add a short comment (optional)')}
        value={text}
        onChange={(e) => setText(e.target.value)}
        style={{ margin: '8px 0' }}
      />
      {error && <p className="hv-error">{error}</p>}
      <button type="submit" disabled={busy}>
        {busy ? t('Sending...') : t('Send comment')}
      </button>
    </form>
  );
}

export default function HandoverPanel({ listingId, onStatus, onCompleted }) {
  const { t } = useT();
  const [info, setInfo] = useState(null);
  const [qr, setQr] = useState(null); // seller: { payload, code, expiresAt }
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // buyer
  const [mode, setMode] = useState('idle'); // idle | scan | confirm
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState(null);
  const doneRef = useRef(false);

  function load() {
    return getHandoverStatus(listingId)
      .then((res) => {
        setInfo(res.data);
        if (onStatus) onStatus(res.data);
        if (res.data.completed && !doneRef.current) {
          const wasWaiting = doneRef.current === false && (qr || mode !== 'idle');
          doneRef.current = true;
          if (wasWaiting && onCompleted) onCompleted();
        }
      })
      .catch(() => {});
  }

  useEffect(() => {
    doneRef.current = false;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId]);

  // While waiting for the other person, check for the result every few seconds
  useEffect(() => {
    if (!info || !info.role || info.completed) return undefined;
    const timer = setInterval(load, 4000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info && info.role, info && !!info.completed, qr, mode]);

  // Countdown for the seller's code
  useEffect(() => {
    if (!qr) return undefined;
    const tick = () => {
      const s = Math.max(Math.floor((new Date(qr.expiresAt).getTime() - Date.now()) / 1000), 0);
      setLeft(s);
      if (s === 0) setQr(null);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [qr]);

  async function showQr() {
    setBusy(true);
    setError('');
    try {
      const res = await createHandoverQr(listingId);
      setQr(res.data);
    } catch (err) {
      setError(errMsg(err, t));
    } finally {
      setBusy(false);
    }
  }

  async function doScan(body) {
    setBusy(true);
    setError('');
    try {
      const res = await scanHandover(body);
      setPreview(res.data);
      setMode('confirm');
    } catch (err) {
      setError(errMsg(err, t));
      setMode('idle');
    } finally {
      setBusy(false);
    }
  }

  async function doConfirm() {
    setBusy(true);
    setError('');
    try {
      await confirmHandover(preview.handoverId);
      setMode('idle');
      setPreview(null);
      doneRef.current = true;
      await load();
      if (onCompleted) onCompleted();
    } catch (err) {
      setError(errMsg(err, t));
      setMode('idle');
    } finally {
      setBusy(false);
    }
  }

  if (!info || !info.role) return null;
  if (!info.held && !info.completed) return null;

  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');

  return (
    <div className="hv-card">
      <style>{`
        .hv-card { margin-top: 12px; padding: 14px; border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-card); }
        .hv-title { margin: 0; font-size: 15px; font-weight: 700; }
        .hv-sub { margin: 4px 0 0; font-size: 13px; line-height: 1.5; color: var(--color-muted); }
        .hv-error { margin: 8px 0 0; font-size: 13px; color: var(--color-warning); }
        .hv-warn { margin: 10px 0 0; padding: 8px 10px; border-radius: 8px; font-size: 12px; line-height: 1.5; background: var(--color-warning-bg); color: var(--color-warning); }
        .hv-qrbox { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 12px; }
        .hv-qrwrap { padding: 12px; background: #fff; border-radius: 12px; }
        .hv-code { font-size: 26px; font-weight: 700; letter-spacing: 0.25em; }
        .hv-timer { font-size: 13px; color: var(--color-muted); }
        .hv-done { padding: 10px 12px; border-radius: 10px; background: var(--color-success-bg); color: var(--color-success); font-size: 14px; font-weight: 600; }
        .hv-cam { position: relative; margin-top: 12px; overflow: hidden; border-radius: 12px; background: #000; aspect-ratio: 1 / 1; }
        .hv-cam video { width: 100%; height: 100%; object-fit: cover; display: block; }
        .hv-frame { position: absolute; inset: 18%; border: 3px solid rgba(255,255,255,0.85); border-radius: 14px; pointer-events: none; }
        .hv-row { display: flex; gap: 8px; margin-top: 10px; }
        .hv-row input { flex: 1; min-width: 0; letter-spacing: 0.2em; text-align: center; font-size: 16px; }
        .hv-moods { display: flex; gap: 8px; margin-top: 6px; flex-wrap: wrap; }
        button.hv-mood { min-width: 0; align-self: auto; padding: 8px 12px; font-size: 13px; background: var(--color-card); color: var(--color-ink); border: 1px solid var(--color-border); }
        button.hv-mood:hover { background: var(--color-surface); color: var(--color-ink); border-color: var(--color-teal); }
        button.hv-mood.on { background: var(--color-success-bg); color: var(--color-success); border-color: var(--color-success); }
        button.hv-mood.on.bad { background: var(--color-warning-bg); color: var(--color-warning); border-color: var(--color-warning); }
        button.hv-full { width: 100%; min-width: 0; align-self: stretch; margin-top: 12px; padding: 12px; }
        button.hv-ghost { background: var(--color-card); color: var(--color-ink); border: 1px solid var(--color-border); }
        button.hv-ghost:hover { background: var(--color-surface); color: var(--color-ink); }
      `}</style>

      <p className="hv-title">{t('Handover')}</p>

      {info.completed ? (
        <>
          <p className="hv-done" style={{ marginTop: 8 }}>{t('Handover completed. The payment was released and the deal is done.')}</p>
          <CommentBox completed={info.completed} onSaved={load} />
        </>
      ) : info.role === 'seller' ? (
        <>
          <p className="hv-sub">
            {t('When the buyer has the item and is happy, show them this code. They scan it to release your payment.')}
          </p>
          {qr ? (
            <div className="hv-qrbox">
              <div className="hv-qrwrap">
                <QRCodeSVG value={qr.payload} size={208} level="M" />
              </div>
              {qr.code && (
                <>
                  <span className="hv-sub">{t('Or the buyer can type this code:')}</span>
                  <span className="hv-code">{qr.code}</span>
                </>
              )}
              <span className="hv-timer">{t('Expires in {time}', { time: `${mm}:${ss}` })}</span>
              <button type="button" className="hv-ghost" onClick={() => setQr(null)} style={{ minWidth: 0 }}>
                {t('Hide code')}
              </button>
            </div>
          ) : (
            <button type="button" className="hv-full" onClick={showQr} disabled={busy}>
              {busy ? t('Please wait...') : t('Show handover QR')}
            </button>
          )}
          <p className="hv-warn">
            {t('Only show this after the buyer has the item. Never send this code or a picture of it to anyone.')}
          </p>
        </>
      ) : (
        <>
          <p className="hv-sub">
            {t('After you have the item and are happy with it, ask the seller to show their QR code, then scan it here. This releases your payment to the seller.')}
          </p>

          {mode === 'idle' && (
            <>
              <button type="button" className="hv-full" onClick={() => { setError(''); setMode('scan'); }}>
                {t('Scan to confirm')}
              </button>
              {info.codeFallback && (
                <div className="hv-row">
                  <input
                    inputMode="numeric"
                    maxLength={6}
                    placeholder={t('6-digit code')}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  />
                  <button
                    type="button"
                    style={{ minWidth: 0 }}
                    disabled={busy || code.length !== 6}
                    onClick={() => doScan({ listingId, code })}
                  >
                    {t('Use code')}
                  </button>
                </div>
              )}
            </>
          )}

          {mode === 'scan' && (
            <>
              <Scanner
                onResult={(data) => doScan({ payload: data })}
                onError={(m) => {
                  setError(m);
                  setMode('idle');
                }}
              />
              <button type="button" className="hv-full hv-ghost" onClick={() => setMode('idle')}>
                {t('Cancel')}
              </button>
            </>
          )}

          {mode === 'confirm' && preview && (
            <div style={{ marginTop: 12 }}>
              <p className="hv-title" style={{ fontSize: 16 }}>
                {t('Release {amount} to {name}?', { amount: money(preview.amount), name: preview.sellerName })}
              </p>
              <p className="hv-sub">{t('Item: {title}', { title: preview.listingTitle })}</p>
              <p className="hv-warn">{t('Only continue if you have the item in your hands and are happy with it. This cannot be undone.')}</p>
              <button type="button" className="hv-full" onClick={doConfirm} disabled={busy}>
                {busy ? t('Releasing...') : t('Yes, I have the item. Release {amount}', { amount: money(preview.amount) })}
              </button>
              <button type="button" className="hv-full hv-ghost" onClick={() => { setMode('idle'); setPreview(null); }} disabled={busy}>
                {t('Cancel')}
              </button>
            </div>
          )}
        </>
      )}

      {error && <p className="hv-error">{error}</p>}
    </div>
  );
}