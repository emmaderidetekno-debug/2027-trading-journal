import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Check,
  ImagePlus,
  LoaderCircle,
  Pencil,
  ShieldCheck,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import { formatDate, formatMoney, formatPrice, formatR, toneClass } from '../utils/format.js';
import { plannedRR, rOf } from '../utils/analytics.js';

function ConfidenceDots({ level }) {
  return (
    <span className="confidence-dots" aria-label={`Conviction ${level} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= level ? 'on' : ''} />
      ))}
    </span>
  );
}

export default function TradeDetail({ trade, currency, onClose, onEdit, onDelete }) {
  const screenshots = trade.screenshots || [];
  const [activeShot, setActiveShot] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const closed = trade.status === 'closed';
  const long = trade.direction === 'long';
  const r = rOf(trade);
  const rr = plannedRR(trade);
  const pnl = Number(trade.pnl) || 0;
  const money = (value) => formatMoney(value, currency, { sign: true });
  const shortId = `SD-${String(trade.id).replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (lightbox) setLightbox(false);
      else if (!deleting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightbox, deleting, onClose]);

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await onDelete(trade.id);
    } catch (err) {
      setError(err.message || 'Could not delete this trade. Try again.');
      setDeleting(false);
    }
  };

  const activeImage = screenshots[Math.min(activeShot, screenshots.length - 1)];

  return (
    <div
      className="drawer-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !deleting) onClose();
      }}
    >
      <aside className="detail-drawer" role="dialog" aria-modal="true" aria-labelledby="trade-detail-title">
        <div className="detail-scroll">
          <div className="detail-topbar">
            <span className="detail-id">Trade record · {shortId}</span>
            <button type="button" className="icon-btn" onClick={onClose} disabled={deleting} aria-label="Close trade details">
              <X size={20} />
            </button>
          </div>

          <header className="detail-hero">
            <div className="detail-title-row">
              <h2 id="trade-detail-title">{trade.pair}</h2>
              <span className={`side-pill ${long ? 'long' : 'short'}`}>{long ? 'Long' : 'Short'}</span>
              <span className={`status-pill ${closed ? 'closed' : 'open'}`}>{closed ? 'Closed' : 'Open'}</span>
              {trade.sample ? <span className="sample-pill">Sample</span> : null}
            </div>
            {closed ? (
              <div className="detail-result">
                <strong className={`detail-pnl ${toneClass(pnl)}`}>{money(pnl)}</strong>
                <span className={`r-pill ${r === null ? '' : toneClass(r)}`}>{r === null ? '—' : formatR(r)}</span>
              </div>
            ) : (
              <div className="detail-result">
                <strong className="detail-pnl neutral">Open position</strong>
                <span className="r-pill neutral">{rr ? `Plan 1 : ${rr.toFixed(2)}` : 'Awaiting exit'}</span>
              </div>
            )}
            <p className="detail-subline">
              {trade.setup} · {trade.timeframe} · {trade.session} · {closed ? 'Closed' : 'Opened'} {formatDate(trade.date, { year: true })}
            </p>
          </header>

          <section className="detail-gallery" aria-label="Setup screenshots">
            {screenshots.length ? (
              <>
                <button type="button" className="detail-chart" onClick={() => setLightbox(true)} aria-label="Open screenshot full screen">
                  <img src={activeImage} alt={`${trade.pair} setup screenshot ${activeShot + 1}`} />
                  <span className="chart-count">Chart {activeShot + 1} of {screenshots.length}</span>
                  <span className="chart-zoom"><ZoomIn size={15} /> Tap to zoom</span>
                </button>
                {screenshots.length > 1 ? (
                  <div className="detail-thumbs">
                    {screenshots.map((src, index) => (
                      <button
                        type="button"
                        key={`${src.slice(0, 30)}-${index}`}
                        className={`detail-thumb ${index === activeShot ? 'active' : ''}`}
                        onClick={() => setActiveShot(index)}
                        aria-label={`Show screenshot ${index + 1}`}
                        aria-pressed={index === activeShot}
                      >
                        <img src={src} alt="" />
                      </button>
                    ))}
                  </div>
                ) : null}
              </>
            ) : (
              <div className="detail-nochart">
                <span className="nochart-icon"><ImagePlus size={22} /></span>
                <div>
                  <strong>No chart attached to this trade.</strong>
                  <span>Add a screenshot of the setup so the picture stays with the numbers.</span>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={onEdit}>
                  Attach chart
                </button>
              </div>
            )}
          </section>

          <section className="detail-section">
            <h3 className="detail-heading">The prices</h3>
            <div className="price-grid">
              <div className="price-cell entry">
                <span>Entry</span>
                <strong>{formatPrice(trade.entry, trade.pair)}</strong>
              </div>
              <div className="price-cell stop">
                <span>Stop loss</span>
                <strong>{formatPrice(trade.stop, trade.pair)}</strong>
              </div>
              <div className="price-cell target">
                <span>Take profit</span>
                <strong>{formatPrice(trade.target, trade.pair)}</strong>
              </div>
              <div className={`price-cell exit ${closed ? '' : 'muted'}`}>
                <span>{closed ? 'Exit' : 'Exit · pending'}</span>
                <strong>{closed ? formatPrice(trade.exit, trade.pair) : '—'}</strong>
              </div>
            </div>
            <div className="detail-mini-stats">
              <div>
                <span>Planned R:R</span>
                <strong>{rr ? `1 : ${rr.toFixed(2)}` : '—'}</strong>
              </div>
              <div>
                <span>Risk at stop</span>
                <strong>{trade.risk ? formatMoney(trade.risk, currency) : '—'}</strong>
              </div>
              <div>
                <span>Result in R</span>
                <strong className={r === null ? '' : toneClass(r)}>{r === null ? '—' : formatR(r)}</strong>
              </div>
            </div>
          </section>

          <section className="detail-section">
            <h3 className="detail-heading">The read</h3>
            <div className="fact-grid">
              <div className="fact">
                <span>Setup</span>
                <strong>{trade.setup || 'Other'}</strong>
              </div>
              <div className="fact">
                <span>Timeframe</span>
                <strong>{trade.timeframe || '—'}</strong>
              </div>
              <div className="fact">
                <span>Session</span>
                <strong>{trade.session || '—'}</strong>
              </div>
              <div className="fact">
                <span>State of mind</span>
                <strong>{trade.mood || '—'}</strong>
              </div>
              <div className="fact">
                <span>Conviction</span>
                <ConfidenceDots level={Number(trade.confidence) || 3} />
              </div>
              <div className="fact">
                <span>Followed plan</span>
                <strong className={trade.followedPlan ? 'pos' : 'neg'}>
                  {trade.followedPlan ? 'Yes, by the book' : 'No, rule broken'}
                </strong>
              </div>
              <div className="fact">
                <span>Trade date</span>
                <strong>{formatDate(trade.date, { year: true, weekday: true })}</strong>
              </div>
              <div className="fact">
                <span>Record</span>
                <strong>{shortId}</strong>
              </div>
            </div>
          </section>

          {trade.thesis || trade.review ? (
            <section className="detail-section">
              <h3 className="detail-heading">The story</h3>
              <div className="detail-notes">
                <div className="detail-note">
                  <span className="micro-label">Why I entered</span>
                  <p>{trade.thesis || 'Nothing written here.'}</p>
                </div>
                <div className="detail-note">
                  <span className="micro-label">What I saw / lesson</span>
                  <p>{trade.review || (closed ? 'No review yet.' : 'The review comes after the exit.')}</p>
                </div>
              </div>
            </section>
          ) : null}

          {trade.tags?.length ? (
            <div className="detail-tags">
              {trade.tags.map((tag) => (
                <span className="tag-pill" key={tag}>#{tag}</span>
              ))}
            </div>
          ) : null}

          <div className="detail-discipline">
            <ShieldCheck size={16} />
            <span>
              {trade.followedPlan
                ? 'Process over outcome: this trade was taken by the book, whatever the result.'
                : 'A rule was broken here. Name it, forgive it, and remove the trigger before the next session.'}
            </span>
          </div>
        </div>

        <footer className={`detail-foot ${confirming ? 'is-confirming' : ''}`}>
          {error ? (
            <div className="form-alert detail-error" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          ) : null}
          {confirming ? (
            <div className="delete-confirm" role="alertdialog" aria-label="Confirm delete">
              <div>
                <strong>Delete this trade for good?</strong>
                <span>The screenshots and notes go with it. This cannot be undone.</span>
              </div>
              <div className="delete-confirm-actions">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)} disabled={deleting}>
                  Keep it
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete} disabled={deleting}>
                  {deleting ? <LoaderCircle size={15} className="spin" /> : <Trash2 size={15} />}
                  {deleting ? 'Deleting…' : 'Delete forever'}
                </button>
              </div>
            </div>
          ) : (
            <div className="detail-foot-row">
              <button type="button" className="btn btn-ghost btn-danger-ghost" onClick={() => setConfirming(true)} disabled={deleting}>
                <Trash2 size={15} />
                Delete
              </button>
              <button type="button" className="btn btn-gold" onClick={onEdit}>
                <Pencil size={15} />
                Edit trade
              </button>
            </div>
          )}
        </footer>
      </aside>

      {lightbox && screenshots.length ? (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="Screenshot full screen" onClick={() => setLightbox(false)}>
          <button type="button" className="lightbox-close" onClick={() => setLightbox(false)} aria-label="Close full screen image">
            <X size={24} />
          </button>
          <img src={activeImage} alt={`${trade.pair} setup screenshot enlarged`} onClick={(event) => event.stopPropagation()} />
          <span className="lightbox-caption">
            <CalendarDays size={14} /> {trade.pair} · {trade.setup} · {formatDate(trade.date, { year: true })}
          </span>
        </div>
      ) : null}
    </div>
  );
}
