import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, FlaskConical, Plus, Sparkles, X } from 'lucide-react';
import { PERIODS } from '../utils/analytics.js';
import { BrandMark } from './Brand.jsx';

export function PageIntro({ eyebrow, title, subtitle, children }) {
  return (
    <div className="page-intro">
      <div className="page-intro-copy">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {children ? <div className="page-intro-side">{children}</div> : null}
    </div>
  );
}

export function PeriodFilter({ value, onChange }) {
  return (
    <div className="segmented" role="group" aria-label="Time period">
      {PERIODS.map((period) => (
        <button
          type="button"
          key={period.value}
          className={value === period.value ? 'active' : ''}
          onClick={() => onChange(period.value)}
          aria-pressed={value === period.value}
        >
          {period.label}
        </button>
      ))}
    </div>
  );
}

export function DemoBanner({ count, onClear, busy = false }) {
  if (!count) return null;
  return (
    <div className="demo-banner" role="status">
      <span className="demo-banner-icon">
        <FlaskConical size={17} />
      </span>
      <div className="demo-banner-copy">
        <strong>You are exploring with sample trades.</strong>
        <span>{count} demo records are mixed into the ledger so you can see every chart at work.</span>
      </div>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onClear} disabled={busy}>
        {busy ? 'Clearing…' : 'Clear sample trades'}
      </button>
    </div>
  );
}

export function PlanBanner({ user, onPay }) {
  if (!user) return null;
  const billing = user.billing || { price: 50, currency: 'KES', days: 30 };
  const priceText = `${billing.currency} ${billing.price}`;
  let text = '';
  let action = false;
  if (user.active) {
    const until = new Date(user.paidUntil).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    text = `Paid plan active until ${until}.`;
  } else if (user.pendingPayment) {
    text = `Payment of ${priceText} sent. The owner will confirm it and open your storage.`;
  } else if (!user.freeTradeUsed) {
    text = `Free trial: your first trade is free. ${priceText} a month keeps your storage after that.`;
  } else {
    text = `Your free trade is used. Pay ${priceText} a month to add more trades and screenshots.`;
    action = true;
  }
  return (
    <div className={`plan-banner ${user.active ? 'is-paid' : ''}`} role="status">
      <div className="plan-banner-copy">
        <strong>{user.username ? `@${user.username}` : 'Member'}</strong>
        <span>{text}</span>
      </div>
      {action ? (
        <button type="button" className="btn btn-gold btn-sm" onClick={onPay}>
          <Sparkles size={15} />
          Pay {priceText}
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title, text, onAdd, onLoadDemo, demoBusy = false, showDemo = true }) {
  return (
    <div className="empty-state">
      <div className="empty-mark">
        <BrandMark size={64} />
      </div>
      <span className="eyebrow">A clean page</span>
      <h2>{title}</h2>
      <p>{text}</p>
      <div className="empty-actions">
        <button type="button" className="btn btn-gold" onClick={onAdd}>
          <Plus size={17} strokeWidth={2.4} />
          Record your first trade
        </button>
        {showDemo && onLoadDemo ? (
          <button type="button" className="btn btn-ghost" onClick={onLoadDemo} disabled={demoBusy}>
            <Sparkles size={16} />
            {demoBusy ? 'Preparing tape…' : 'Explore with sample data'}
          </button>
        ) : null}
      </div>
      <span className="empty-footnote">Your trades and screenshots stay private to your account.</span>
    </div>
  );
}

export function Toast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(onDismiss, 3800);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;
  const isError = toast.kind === 'error';
  return (
    <div className={`toast ${isError ? 'toast-error' : ''}`} role="status" aria-live="polite">
      {isError ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
      <span>{toast.message}</span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss message">
        <X size={15} />
      </button>
    </div>
  );
}
