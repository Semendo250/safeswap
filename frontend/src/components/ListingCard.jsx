import { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import FavoriteButton from './FavoriteButton';
import FeePreview from './FeePreview';
import { optimizeImage } from '../utils/image';
import { useLowData } from '../utils/lowData';

function statusLabel(l) {
  if (!l.status || l.status === 'active') return '';
  if (l.status === 'unavailable') return l.unavailableReason === 'sold_elsewhere' ? 'Sold elsewhere' : 'Unavailable';
  if (l.status === 'sold') return 'Sold';
  if (l.status === 'expired') return 'Expired';
  return 'Not available';
}

const PROTECTED_TEXT = 'Pay through SafeSwap and your money is held until you confirm the handover.';

const protectedStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '2px 8px',
  borderRadius: 999,
  fontSize: 11,
  fontWeight: 600,
  lineHeight: 1.4,
  whiteSpace: 'nowrap',
  background: 'var(--color-success-bg)',
  color: 'var(--color-success)',
};

// The small green shield shown on listings that are still for sale
function ProtectedBadge() {
  return (
    <span style={protectedStyle} title={PROTECTED_TEXT}>
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
      SafeSwap Protected
    </span>
  );
}

// variant "row" is the compact list row (Saved, seller profiles, your listings).
// variant "card" is the big photo card used on Browse.
// protectedBadge={false} hides the "SafeSwap Protected" badge.
export default function ListingCard({ listing, onFavoriteChange, variant = 'row', protectedBadge = true }) {
  const { user } = useContext(AuthContext);
  const low = useLowData();
  const [imgLoaded, setImgLoaded] = useState(false);
  const own = user && listing.seller && String(listing.seller._id) === String(user.id);
  const showHeart = user?.role !== 'admin' && !own;
  const unavailable = statusLabel(listing);
  const verified = listing.category === 'phone' && listing.imeiStatus === 'clean';
  const showFee = own && (!listing.status || listing.status === 'active');
  // Only listings that are still for sale are protected
  const showProtected = protectedBadge && !unavailable;

  const heart = showHeart ? (
    <FavoriteButton
      listingId={listing._id}
      initial={!!listing.isFavorite}
      variant="icon"
      onChange={(v) => onFavoriteChange && onFavoriteChange(listing._id, v)}
    />
  ) : null;

  if (variant === 'card') {
    return (
      <Link
        to={`/listings/${listing._id}`}
        className={unavailable ? 'lc-card lc-unavail' : 'lc-card'}
        style={{ color: 'inherit' }}
      >
        <div className={imgLoaded ? 'lc-photo' : 'lc-photo sk'}>
          <img
            src={optimizeImage(listing.photos?.[0], low ? 260 : 500)}
            alt={listing.title}
            loading="lazy"
            decoding="async"
            onLoad={() => setImgLoaded(true)}
            ref={(el) => {
              if (el && el.complete && el.naturalWidth > 0) setImgLoaded(true);
            }}
          />
          {heart && <div className="lc-heart">{heart}</div>}
          {unavailable && <span className="badge lc-status">{unavailable}</span>}
        </div>
        <div className="lc-body">
          <div className="lc-price">KES {Number(listing.price).toLocaleString()}</div>
          <div className="lc-title">{listing.title}</div>
          <div className="lc-meta">
            <span className="lc-seller">{listing.seller?.fullName}</span>
            {verified && <span className="badge badge-gold">Verified</span>}
          </div>
          {showProtected && (
            <div style={{ marginTop: 6 }}>
              <ProtectedBadge />
            </div>
          )}
          {showFee && <FeePreview category={listing.category} amount={listing.price} compact />}
        </div>
      </Link>
    );
  }

  return (
    <Link to={`/listings/${listing._id}`} className="divider-row" style={{ color: 'inherit' }}>
      <img
        src={optimizeImage(listing.photos?.[0], low ? 100 : 160)}
        alt={listing.title}
        loading="lazy"
        decoding="async"
        style={{ width: '68px', height: '68px', objectFit: 'cover', borderRadius: 'var(--radius)', flexShrink: 0, border: '1px solid var(--color-border)' }}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 600 }}>{listing.title}</span>
          {verified && <span className="badge badge-gold">Verified</span>}
          {unavailable && <span className="badge">{unavailable}</span>}
          {showProtected && <ProtectedBadge />}
        </div>
        <p style={{ margin: '3px 0 0', fontSize: '13px', color: 'var(--color-muted)' }}>
          KES {Number(listing.price).toLocaleString()} &middot; {listing.seller?.fullName}
        </p>
        {showFee && <FeePreview category={listing.category} amount={listing.price} compact />}
      </div>
      {heart}
    </Link>
  );
}