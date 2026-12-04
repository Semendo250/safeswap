import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import CategoryTabs from '../components/CategoryTabs';
import { createListing } from '../api/listings.api';
import BackButton from '../components/BackButton';
import FeePreview from '../components/FeePreview';
import { compressImage, getLowData, PRESET } from '../utils/lowData';
import { useT } from '../i18n/LanguageContext';

const cardStyle = {
  background: 'var(--color-card)',
  border: '1px solid var(--color-border)',
  borderRadius: 14,
  padding: 18,
  marginBottom: 16,
  boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
};

const sectionLabelStyle = {
  fontSize: 12,
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: 'var(--color-teal)',
  marginBottom: 12,
  display: 'flex',
  alignItems: 'center',
  gap: 6,
};

const fieldLabelStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  fontSize: 13,
  color: 'var(--color-muted)',
  marginBottom: 6,
  fontWeight: 500,
};

function UploadBox({ icon, mainText, subText, filesSummary, onClick }) {
  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      style={{
        border: '2px dashed var(--color-border)',
        borderRadius: 12,
        padding: '22px 16px',
        textAlign: 'center',
        background: 'var(--color-surface)',
        cursor: 'pointer',
      }}
    >
      <div style={{ fontSize: 26, marginBottom: 6 }}>{icon}</div>
      <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-teal)' }}>
        {filesSummary || mainText}
      </div>
      <div style={{ fontSize: 12, color: 'var(--color-muted)', marginTop: 3 }}>{subText}</div>
    </div>
  );
}

export default function CreateListing() {
  const { t } = useT();
  const navigate = useNavigate();
  const [category, setCategory] = useState('general');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [imei, setImei] = useState('');
  const [photos, setPhotos] = useState([]);
  const [proofPhoto, setProofPhoto] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Set after a phone listing is sent for review: { id, flagged }
  const [reviewInfo, setReviewInfo] = useState(null);

  const proofInputRef = useRef(null);
  const photosInputRef = useRef(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (category === 'phone' && (!imei || !proofPhoto)) {
      setError(t('IMEI and a proof photo are required for phone listings'));
      return;
    }
    if (photos.length === 0) {
      setError(t('At least one photo is required'));
      return;
    }

    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('price', price);
    formData.append('category', category);
    if (category === 'phone') {
      formData.append('imei', imei);
      formData.append('proofPhoto', proofPhoto);
    }
    photos.forEach((file) => formData.append('photos', file));

    try {
      setSubmitting(true);
      const res = await createListing(formData);
      if (res.data.underReview) {
        // Phone listings wait for admin approval, so show a "submitted" screen instead of a live page
        setReviewInfo({ id: res.data._id, flagged: !!res.data.flagged });
      } else {
        navigate(`/listings/${res.data._id}`);
      }
    } catch (err) {
      setError(err.response?.data?.error || t('Failed to create listing'));
    } finally {
      setSubmitting(false);
    }
  }

  if (reviewInfo) {
    return (
      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '16px', boxSizing: 'border-box' }}>
        <div
          style={{
            minHeight: '60vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: '72px',
              height: '72px',
              borderRadius: '50%',
              background: 'var(--color-gold-bg)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '20px',
            }}
          >
            <span style={{ fontSize: '34px' }}>&#9203;</span>
          </div>
          <h2 style={{ fontSize: '20px', margin: '0 0 10px' }}>{t('Submitted for review')}</h2>
          <p style={{ color: 'var(--color-muted)', maxWidth: '340px', lineHeight: 1.5, margin: 0 }}>
            {reviewInfo.flagged
              ? t('This device was flagged, so an admin will check it carefully before it can go live. ')
              : t('Phone listings are checked by an admin before they go live. ')}
            {t('You will get a notification as soon as it is approved. Until then, only you can see it.')}
          </p>
          <div style={{ display: 'flex', gap: '10px', marginTop: '20px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" onClick={() => navigate(`/listings/${reviewInfo.id}`)}>
              {t('View my listing')}
            </button>
            <button type="button" className="btn-outline" onClick={() => navigate('/browse')}>
              {t('Browse listings')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '640px', margin: '0 auto', padding: '16px', boxSizing: 'border-box' }}>
      <BackButton />
      <h1 style={{ fontSize: 26, margin: '0 0 16px' }}>{t('Create listing')}</h1>

      <div style={{ marginBottom: 18 }}>
        <CategoryTabs value={category} onChange={setCategory} />
      </div>

      <form onSubmit={handleSubmit}>
        <div style={cardStyle}>
          <div style={sectionLabelStyle}>📝 {t('Item details')}</div>

          <div style={{ marginBottom: 12 }}>
            <div style={fieldLabelStyle}>🏷️ {t('Title')}</div>
            <input
              placeholder={t('Title including name of your item')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={fieldLabelStyle}>💬 {t('Description')}</div>
            <textarea
              placeholder={t('Tell us more about your item — condition, accessories, reason for selling')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ width: '100%', minHeight: 70 }}
            />
          </div>

          <div>
            <div style={fieldLabelStyle}>💵 {t('Price (KES)')}</div>
            <input
              type="number"
              placeholder={t('e.g. 12000')}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
              style={{ width: '100%' }}
            />
            <FeePreview category={category} amount={price} approximate />
          </div>
        </div>

        {category === 'phone' && (
          <div style={cardStyle}>
            <div style={sectionLabelStyle}>🔒 {t('Verification')}</div>

            <div style={{ marginBottom: 12 }}>
              <div style={fieldLabelStyle}>🔢 {t('IMEI (15 digits)')}</div>
              <input
                placeholder={t('Dial *#06# to find it')}
                value={imei}
                onChange={(e) => setImei(e.target.value)}
                maxLength={15}
                style={{ width: '100%' }}
              />
            </div>

            <div
              style={{
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 12,
                padding: 14,
                fontSize: 13,
                color: 'var(--color-ink)',
                lineHeight: 1.5,
                marginBottom: 16,
                display: 'flex',
                gap: 10,
              }}
            >
              <div style={{ fontSize: 18, flexShrink: 0 }}>ℹ️</div>
              <div>
                {t("One photo showing your phone's IMEI screen together with your National ID, School ID, or School Temporary ID — both clearly visible in the same shot.")}
                <br />
                <br />
                {t('To find your IMEI: dial')}{' '}
                <code
                  style={{
                    background: 'color-mix(in srgb, var(--color-primary) 10%, transparent)',
                    padding: '1px 6px',
                    borderRadius: 5,
                    fontWeight: 700,
                  }}
                >
                  *#06#
                </code>{' '}
                {t('and photograph the screen next to your ID.')}
              </div>
            </div>

            <div>
              <div style={fieldLabelStyle}>📸 {t('Proof photo')}</div>
              <input
                ref={proofInputRef}
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files[0];
                  setProofPhoto(f ? await compressImage(f, PRESET.proof()) : null);
                }}
                style={{ display: 'none' }}
              />
              <UploadBox
                icon="⬆️"
                mainText={t('Tap to upload proof photo')}
                subText={proofPhoto ? proofPhoto.name : t('IMEI screen + ID, one shot')}
                onClick={() => proofInputRef.current?.click()}
              />
            </div>
          </div>
        )}

        <div style={cardStyle}>
          <div style={sectionLabelStyle}>🖼️ {t('Item photos')}</div>
          <div>
            <div style={fieldLabelStyle}>{t('Up to 5 photos')}</div>
            <input
              ref={photosInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={async (e) => {
                const files = Array.from(e.target.files).slice(0, 5);
                const low = getLowData();
                setPhotos(await Promise.all(files.map((f) => compressImage(f, PRESET.photo(low)))));
              }}
              style={{ display: 'none' }}
            />
            <UploadBox
              icon="🖼️"
              mainText={t('Tap to add photos')}
              subText={
                photos.length > 0
                  ? t(photos.length === 1 ? '{n} photo selected' : '{n} photos selected', { n: photos.length })
                  : t('Clear photos sell faster')
              }
              onClick={() => photosInputRef.current?.click()}
            />
          </div>
        </div>

        {category === 'phone' && (
          <p style={{ fontSize: 13, color: 'var(--color-muted)', lineHeight: 1.5, margin: '0 0 12px' }}>
            {t('Phone listings are checked by an admin before they go live. You will be notified when yours is approved.')}
          </p>
        )}

        {error && <p style={{ color: 'var(--color-warning)', marginBottom: 12 }}>{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          style={{
            width: '100%',
            padding: 15,
            fontSize: 16,
            fontWeight: 700,
            borderRadius: 12,
            boxShadow: '0 4px 14px color-mix(in srgb, var(--color-primary) 25%, transparent)',
          }}
        >
          {category === 'phone'
            ? submitting
              ? t('Submitting...')
              : t('Submit for review')
            : submitting
            ? t('Publishing...')
            : t('Publish listing')}
        </button>
      </form>
    </div>
  );
}