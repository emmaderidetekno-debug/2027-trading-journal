export default function TradeThumb({ trade, size = 'md' }) {
  const shot = trade?.screenshots?.[0];
  if (shot) {
    return (
      <div className={`trade-thumb trade-thumb-${size}`}>
        <img src={shot} alt="" loading="lazy" />
      </div>
    );
  }
  const long = trade?.direction !== 'short';
  return (
    <div className={`trade-thumb trade-thumb-${size} trade-thumb-fallback ${long ? 'is-long' : 'is-short'}`} aria-hidden="true">
      <svg viewBox="0 0 64 44" fill="none" xmlns="http://www.w3.org/2000/svg">
        {long ? (
          <>
            <path d="M5 34 17 26l9 4 12-14 10 5 11-13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
            <rect x="13" y="23" width="4" height="11" rx="1" fill="currentColor" opacity="0.45" />
            <rect x="28" y="18" width="4" height="10" rx="1" fill="currentColor" opacity="0.55" />
            <rect x="45" y="8" width="4" height="12" rx="1" fill="currentColor" opacity="0.7" />
          </>
        ) : (
          <>
            <path d="M5 11 16 17l9-3 11 12 11-4 11 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
            <rect x="13" y="10" width="4" height="11" rx="1" fill="currentColor" opacity="0.45" />
            <rect x="28" y="14" width="4" height="12" rx="1" fill="currentColor" opacity="0.55" />
            <rect x="45" y="23" width="4" height="12" rx="1" fill="currentColor" opacity="0.7" />
          </>
        )}
      </svg>
    </div>
  );
}
