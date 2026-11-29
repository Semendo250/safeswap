import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import BackButton from '../components/BackButton';
import Avatar from '../components/Avatar';
import TrustBadge from '../components/TrustBadge';
import VerificationBadge from '../components/VerificationBadge';
import ListingCard from '../components/ListingCard';
import { Stars } from '../components/Stars';
import { getSellerReviews } from '../api/reviews.api';
import { getListings } from '../api/listings.api';
import { Sk, SkGrid } from '../components/Skeleton';

function when(value) {
  return new Date(value).toLocaleDateString([], { dateStyle: 'medium' });
}

export default function SellerProfile() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    Promise.allSettled([getSellerReviews(id), getListings(null, { seller: id })]).then(([r, l]) => {
      if (cancelled) return;
      if (r.status === 'fulfilled') setData(r.value.data);
      else setNotFound(true);
      setListings(l.status === 'fulfilled' ? l.value.data : []);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="container">
        <BackButton />
        <div role="status" aria-label="Loading seller" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, paddingBottom: 16 }}>
          <Sk w={80} h={80} r={999} />
          <Sk w={160} h={18} />
          <Sk w={120} h={12} />
        </div>
        <SkGrid count={4} />
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="container">
        <BackButton />
        <p style={{ color: 'var(--color-muted)' }}>This seller isn't available.</p>
      </div>
    );
  }

  const { seller, reviews } = data;
  const sold = typeof seller.completedSales === 'number' ? seller.completedSales : null;

  return (
    <div className="container">
      <style>{`
        .sp-stats { display: flex; justify-content: center; gap: 28px; margin-top: 12px; }
        .sp-stat { display: flex; flex-direction: column; align-items: center; gap: 1px; }
        .sp-stat-num { font-size: 18px; font-weight: 700; color: var(--color-ink); }
        .sp-stat-label { font-size: 12px; color: var(--color-muted); }
        .sp-section { display: flex; align-items: baseline; gap: 8px; margin: 22px 0 12px; }
        .sp-section h3 { margin: 0; font-size: 16px; }
        .sp-count { font-size: 13px; color: var(--color-muted); }
      `}</style>

      <BackButton />

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 4,
          paddingBottom: 16,
          borderBottom: '1px solid var(--color-border)',
        }}
      >
        <Avatar src={seller.profilePicture} name={seller.fullName} size={80} />
        <span style={{ fontWeight: 600, fontSize: 18, marginTop: 6 }}>{seller.fullName}</span>
        {seller.ratingCount > 0 ? (
          <span style={{ fontSize: 13, color: 'var(--color-muted)' }}>
            <Stars value={seller.ratingAverage} size={16} /> {seller.ratingAverage} ({seller.ratingCount} review
            {seller.ratingCount === 1 ? '' : 's'})
          </span>
        ) : (
          <span style={{ fontSize: 13, color: 'var(--color-muted)' }}>No reviews yet</span>
        )}
        <div style={{ display: 'flex', gap: 6, marginTop: 6, justifyContent: 'center' }}>
          <TrustBadge score={seller.trustScore} />
          <VerificationBadge verificationPath={seller.verificationPath} />
        </div>

        <div className="sp-stats">
          {sold !== null && (
            <div className="sp-stat">
              <span className="sp-stat-num">{sold}</span>
              <span className="sp-stat-label">sold</span>
            </div>
          )}
          <div className="sp-stat">
            <span className="sp-stat-num">{listings.length}</span>
            <span className="sp-stat-label">for sale</span>
          </div>
          {seller.ratingCount > 0 && (
            <div className="sp-stat">
              <span className="sp-stat-num">{seller.ratingCount}</span>
              <span className="sp-stat-label">review{seller.ratingCount === 1 ? '' : 's'}</span>
            </div>
          )}
        </div>
      </div>

      <div className="sp-section">
        <h3>Listings for sale</h3>
        {listings.length > 0 && <span className="sp-count">{listings.length}</span>}
      </div>
      {listings.length === 0 ? (
        <p style={{ color: 'var(--color-muted)', fontSize: 14 }}>Nothing for sale right now.</p>
      ) : (
        <div className="lc-grid">
          {listings.map((l) => (
            <ListingCard key={l._id} listing={l} variant="card" />
          ))}
        </div>
      )}

      <div className="sp-section" style={{ marginTop: 28 }}>
        <h3>Reviews</h3>
        {reviews.length > 0 && <span className="sp-count">{reviews.length}</span>}
      </div>
      {reviews.length === 0 ? (
        <p style={{ color: 'var(--color-muted)', fontSize: 14 }}>Buyers can leave a review after a completed deal.</p>
      ) : (
        reviews.map((r) => (
          <div key={r._id} style={{ padding: '10px 0', borderTop: '1px solid var(--color-border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <Stars value={r.rating} size={15} />
              <span style={{ fontSize: 12, color: 'var(--color-muted)' }}>{when(r.createdAt)}</span>
            </div>
            {r.comment && <p style={{ margin: '4px 0 0', fontSize: 14 }}>{r.comment}</p>}
            <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--color-muted)' }}>
              {r.reviewerName}
              {r.listingTitle ? ` · ${r.listingTitle}` : ''}
            </p>
          </div>
        ))
      )}
    </div>
  );
}