import { useContext, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { submitDispute } from '../api/disputes.api';
import { useT } from '../i18n/LanguageContext';

export default function ComplaintForm() {
  const { user } = useContext(AuthContext);
  const { t } = useT();
  const [searchParams] = useSearchParams();
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [listingRef, setListingRef] = useState(searchParams.get('listing') || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(null);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;

    let listingId = '';
    const ref = listingRef.trim();
    if (ref) {
      const m = ref.match(/[a-f\d]{24}/i);
      if (!m) {
        setError(t("That listing link or ID isn't valid. Clear the field or paste the link from the listing page."));
        return;
      }
      listingId = m[0];
    }

    setBusy(true);
    setError('');
    try {
      const res = await submitDispute(subject.trim(), details.trim(), listingId);
      setSent({ ref: res.data.ref, id: res.data.id });
      setSubject('');
      setDetails('');
      setListingRef('');
    } catch (err) {
      if (!err.response) setError(t('Network error. Check your connection and try again.'));
      else setError(err.response.data?.error || t('Could not send your message. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  const box = {
    border: '1px solid var(--color-border)',
    borderRadius: 10,
    padding: 14,
    background: 'var(--color-card)',
    marginTop: 8,
  };

  return (
    <>
      <h2 id="complaint">{t('Send us a message')}</h2>

      {!user ? (
        <div style={box}>
          <p style={{ margin: 0, fontSize: 14 }}>
            <Link to="/login">{t('Log in')}</Link>
            {t(' to message support from the app. You can also reach us on WhatsApp or by email above.')}
          </p>
        </div>
      ) : sent ? (
        <div style={{ ...box, borderColor: 'var(--color-success)', background: 'var(--color-success-bg)' }}>
          <p style={{ margin: '0 0 6px', fontWeight: 700, color: 'var(--color-success)' }}>
            {t('Message received. Your reference is {ref}.', { ref: sent.ref })}
          </p>
          <p style={{ margin: '0 0 10px', fontSize: 14 }}>
            {t('An admin will reply, and you will get a notification when they do. You can read the reply and answer it in ')}
            <Link to={`/my-complaints/${sent.id}`}>{t('your conversation')}</Link>.
          </p>
          <button type="button" onClick={() => setSent(null)}>
            {t('Send another')}
          </button>
        </div>
      ) : (
        <form onSubmit={submit} style={box}>
          <p style={{ margin: '0 0 6px', fontSize: 14, color: 'var(--color-muted)' }}>
            {t('Tell us what went wrong. Include the listing name and what you expected.')}
          </p>
          <p style={{ margin: '0 0 10px', fontSize: 13 }}>
            <Link to="/my-complaints">{t('See your earlier messages and replies')}</Link>
          </p>
          <input
            placeholder={t('Subject, e.g. Item not as described')}
            value={subject}
            maxLength={120}
            onChange={(e) => setSubject(e.target.value)}
            style={{ marginBottom: 8 }}
          />
          <input
            placeholder={t('Listing link or ID (optional, helps us check the price you agreed)')}
            value={listingRef}
            onChange={(e) => setListingRef(e.target.value)}
            style={{ marginBottom: 8 }}
          />
          <textarea
            rows={5}
            placeholder={t('What happened?')}
            value={details}
            maxLength={2000}
            onChange={(e) => setDetails(e.target.value)}
            style={{ marginBottom: 8 }}
          />
          {error && <p style={{ color: 'var(--color-warning)', fontSize: 13, margin: '0 0 8px' }}>{error}</p>}
          <button type="submit" disabled={busy || subject.trim().length < 3 || details.trim().length < 3}>
            {busy ? t('Sending...') : t('Send message')}
          </button>
        </form>
      )}
    </>
  );
}