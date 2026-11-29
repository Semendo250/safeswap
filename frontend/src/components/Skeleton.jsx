import { useLocation } from 'react-router-dom';

// One grey shimmering bar
export function Sk({ w = '100%', h = 12, r = 6, style }) {
  return <span className="sk" style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

// Lines of text
export function SkLines({ lines = 3, last = '60%' }) {
  return (
    <div className="sk-stack" style={{ gap: 9 }}>
      {Array.from({ length: lines }).map((_, i) => (
        <Sk key={i} h={11} w={i === lines - 1 ? last : '100%'} />
      ))}
    </div>
  );
}

// A list of rows: photo or avatar on the left, lines on the right (messages, purchases, reports, users)
export function SkList({ count = 4, card = true, photo = 56 }) {
  return (
    <div className="sk-stack" role="status" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={`sk-row${card ? ' sk-card' : ''}`}>
          {photo > 0 && <Sk w={photo} h={photo} r={12} style={{ flexShrink: 0 }} />}
          <div style={{ flex: 1, minWidth: 0 }}>
            <Sk w="55%" h={14} style={{ marginBottom: 10 }} />
            <Sk w="90%" h={10} style={{ marginBottom: 8 }} />
            <Sk w="35%" h={10} />
          </div>
        </div>
      ))}
    </div>
  );
}

// Listing cards, same shape as the real ones (Browse, Saved, seller profiles)
export function SkGrid({ count = 6 }) {
  return (
    <div className="lc-grid" role="status" aria-label="Loading listings">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="sk-card" style={{ padding: 0, overflow: 'hidden' }}>
          <Sk h={0} r={0} style={{ aspectRatio: '1 / 1', height: 'auto' }} />
          <div style={{ padding: '10px 12px 12px' }}>
            <Sk w="40%" h={16} style={{ marginBottom: 10 }} />
            <Sk w="90%" h={11} style={{ marginBottom: 7 }} />
            <Sk w="60%" h={11} />
          </div>
        </div>
      ))}
    </div>
  );
}

// Row of stat boxes (dashboards)
export function SkStats({ count = 4 }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="sk-card">
          <Sk w="45%" h={22} style={{ marginBottom: 10 }} />
          <Sk w="70%" h={10} />
        </div>
      ))}
    </div>
  );
}

// Whole-page skeletons, picked by the address in App.jsx
const GRID_PAGES = ['/browse', '/saved'];
const FORM_PAGES = ['/login', '/signup', '/forgot-password', '/reset-password', '/verify-otp', '/profile', '/create-listing', '/report'];
const DETAIL_PAGES = ['/listings/', '/sellers/', '/requests/'];

export default function PageSkeleton() {
  const { pathname } = useLocation();
  const starts = (list) => list.some((p) => pathname === p || pathname.startsWith(p));

  if (pathname.startsWith('/admin')) {
    return (
      <div className="sk-page wide" role="status" aria-label="Loading page">
        <Sk w="30%" h={24} style={{ marginBottom: 8 }} />
        <Sk w="60%" h={12} style={{ marginBottom: 18 }} />
        <SkStats />
        <div style={{ height: 14 }} />
        <SkList count={3} />
      </div>
    );
  }

  if (starts(GRID_PAGES)) {
    return (
      <div className="sk-page wide" role="status" aria-label="Loading page">
        <Sk w="34%" h={24} style={{ marginBottom: 16 }} />
        <Sk h={42} r={10} style={{ marginBottom: 16 }} />
        <SkGrid count={6} />
      </div>
    );
  }

  if (starts(DETAIL_PAGES)) {
    return (
      <div className="sk-page" role="status" aria-label="Loading page">
        <Sk h={0} r={14} style={{ aspectRatio: '4 / 3', height: 'auto', marginBottom: 16 }} />
        <Sk w="60%" h={22} style={{ marginBottom: 12 }} />
        <Sk w="30%" h={20} style={{ marginBottom: 16 }} />
        <SkLines lines={4} />
      </div>
    );
  }

  if (starts(FORM_PAGES)) {
    return (
      <div className="sk-page" style={{ maxWidth: 460 }} role="status" aria-label="Loading page">
        <Sk w="50%" h={24} style={{ marginBottom: 18 }} />
        {[0, 1, 2, 3].map((n) => (
          <Sk key={n} h={44} r={10} style={{ marginBottom: 12 }} />
        ))}
        <Sk h={44} r={10} />
      </div>
    );
  }

  return (
    <div className="sk-page" role="status" aria-label="Loading page">
      <Sk w="38%" h={24} style={{ marginBottom: 16 }} />
      <SkList count={4} />
    </div>
  );
}