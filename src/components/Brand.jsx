export function BrandMark({ size = 46 }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 56 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="28" cy="28" r="26.2" stroke="currentColor" strokeWidth="1.1" />
      <circle cx="28" cy="28" r="22.2" stroke="currentColor" strokeWidth="0.55" opacity="0.55" />
      <path d="M19 15.5h18M28 9v4M28 43v4" stroke="currentColor" strokeWidth="0.7" opacity="0.7" />
      <path d="M17 38.5 22.5 33l4 3.5 7-8 5.5 5.5" stroke="#49c690" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <text x="28" y="29" textAnchor="middle" fontFamily="'Cormorant Garamond', Georgia, serif" fontSize="18" fontWeight="700" fill="currentColor" letterSpacing="-0.5">
        SD
      </text>
      <text x="28" y="40.5" textAnchor="middle" fontFamily="'DM Sans', sans-serif" fontSize="5.3" fontWeight="700" fill="currentColor" letterSpacing="1.8">
        FX
      </text>
    </svg>
  );
}

export function BrandLockup({ compact = false, onClick = null }) {
  const content = (
    <>
      <BrandMark size={compact ? 34 : 46} />
      <span className="brand-copy">
        <span className="brand-name">ST. DERRICK&apos;S FX</span>
        <span className="brand-sub">The Trader&apos;s Ledger</span>
      </span>
    </>
  );
  if (onClick) {
    return (
      <button type="button" className={`brand-lockup ${compact ? 'compact' : ''}`} onClick={onClick} aria-label="Go to overview">
        {content}
      </button>
    );
  }
  return <div className={`brand-lockup ${compact ? 'compact' : ''}`}>{content}</div>;
}
