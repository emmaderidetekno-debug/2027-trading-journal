import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ImagePlus,
  LoaderCircle,
  LockKeyhole,
  Save,
  TrendingDown,
  TrendingUp,
  UploadCloud,
  X,
} from 'lucide-react';
import { MOODS, PAIRS, PAIR_MAP, SESSION_OPTIONS, SETUPS, TIMEFRAMES } from '../data/constants.js';
import { formatMoney, formatR, todayISO, toneClass } from '../utils/format.js';

const MAX_SHOTS = 4;
const MAX_FILE_BYTES = 15 * 1024 * 1024;

function toInput(value) {
  return value === null || value === undefined ? '' : String(value);
}

function buildInitial(trade) {
  if (!trade) {
    return {
      pair: 'XAUUSD',
      customPair: '',
      direction: 'long',
      status: 'closed',
      date: todayISO(),
      entry: '',
      stop: '',
      target: '',
      exit: '',
      risk: '',
      pnl: '',
      setup: 'Breakout',
      timeframe: 'M15',
      session: 'London',
      confidence: 3,
      mood: 'Focused',
      followedPlan: true,
      thesis: '',
      review: '',
      tags: '',
    };
  }
  const known = Boolean(PAIR_MAP[trade.pair]);
  return {
    pair: known ? trade.pair : 'OTHER',
    customPair: known ? '' : trade.pair || '',
    direction: trade.direction || 'long',
    status: trade.status || 'closed',
    date: trade.date || todayISO(),
    entry: toInput(trade.entry),
    stop: toInput(trade.stop),
    target: toInput(trade.target),
    exit: toInput(trade.exit),
    risk: toInput(trade.risk),
    pnl: toInput(trade.pnl),
    setup: SETUPS.includes(trade.setup) ? trade.setup : 'Other',
    timeframe: TIMEFRAMES.includes(trade.timeframe) ? trade.timeframe : 'M15',
    session: SESSION_OPTIONS.includes(trade.session) ? trade.session : 'Other',
    confidence: Number(trade.confidence) || 3,
    mood: MOODS.includes(trade.mood) ? trade.mood : 'Calm',
    followedPlan: trade.followedPlan !== false,
    thesis: trade.thesis || '',
    review: trade.review || '',
    tags: Array.isArray(trade.tags) ? trade.tags.join(', ') : '',
  };
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('That image could not be read.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 1600;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (!width || !height) {
          reject(new Error('That image has no readable size.'));
          return;
        }
        if (Math.max(width, height) > maxSide) {
          const scale = maxSide / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/webp', 0.82);
        if (!dataUrl.startsWith('data:image/webp')) dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        const bytes = Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);
        if (bytes > 5.5 * 1024 * 1024) {
          reject(new Error('That screenshot is still too large. Crop it and try again.'));
          return;
        }
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('That image could not be opened. Try PNG, JPG or WebP.'));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function firstErrorKey(errors) {
  return ['pair', 'customPair', 'entry', 'stop', 'target', 'exit', 'risk', 'pnl', 'date'].find((key) => errors[key]);
}

export default function TradeForm({ trade = null, settings, onSubmit, onClose }) {
  const editing = Boolean(trade);
  const [values, setValues] = useState(() => buildInitial(trade));
  const [shots, setShots] = useState(() => (trade?.screenshots || []).map((src) => ({ src, isNew: false })));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);
  const formRef = useRef(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saving]);

  const update = (field, value) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (formError) setFormError('');
  };

  const entry = Number(values.entry);
  const stop = Number(values.stop);
  const target = Number(values.target);
  const risk = Number(values.risk);
  const pnl = Number(values.pnl);
  const hasEntry = Number.isFinite(entry) && entry > 0;
  const plannedRR = hasEntry && Number.isFinite(stop) && Number.isFinite(target) && stop > 0 && target > 0 && entry !== stop
    ? Math.abs(target - entry) / Math.abs(entry - stop)
    : null;
  const realisedR = Number.isFinite(risk) && risk > 0 && values.pnl !== '' && Number.isFinite(pnl) ? pnl / risk : null;
  const guardAmount = Number(settings?.startingBalance || 0) * Number(settings?.maxRiskPct || 0) / 100;
  const overGuard = Number.isFinite(risk) && risk > 0 && guardAmount > 0 && risk > guardAmount + 0.005;

  const addFiles = async (fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    const free = MAX_SHOTS - shots.length;
    if (free <= 0) {
      setFormError(`You can attach up to ${MAX_SHOTS} screenshots to one trade.`);
      return;
    }
    if (incoming.length > free) {
      setFormError(`Only ${free} more ${free === 1 ? 'screenshot fits' : 'screenshots fit'}. Extra files were skipped.`);
    } else {
      setFormError('');
    }
    setProcessing(true);
    const accepted = [];
    for (const file of incoming.slice(0, free)) {
      if (!file.type.startsWith('image/')) {
        setFormError('Only image files can be attached (PNG, JPG or WebP).');
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setFormError(`${file.name} is over 15 MB. Use a smaller image.`);
        continue;
      }
      try {
        const src = await compressImage(file);
        accepted.push({ src, isNew: true });
      } catch (err) {
        setFormError(err.message || 'One image could not be prepared.');
      }
    }
    if (accepted.length) setShots((prev) => [...prev, ...accepted].slice(0, MAX_SHOTS));
    setProcessing(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeShot = (index) => {
    setShots((prev) => prev.filter((_, i) => i !== index));
  };

  const validate = () => {
    const next = {};
    if (values.pair === 'OTHER') {
      const custom = values.customPair.trim().toUpperCase().replace(/\s+/g, '');
      if (!/^[A-Z0-9._/-]{2,16}$/.test(custom)) next.customPair = 'Enter a symbol with 2–16 letters or numbers.';
    }
    if (!values.date) next.date = 'Pick the trade date.';

    const checkPositive = (field, label, required) => {
      const raw = String(values[field] ?? '').trim();
      if (!raw) {
        if (required) next[field] = `${label} is required.`;
        return;
      }
      const n = Number(raw);
      if (!Number.isFinite(n) || n <= 0) next[field] = `${label} must be a number above zero.`;
    };

    checkPositive('entry', 'Entry price', true);
    checkPositive('stop', 'Stop loss', false);
    checkPositive('target', 'Take profit', false);
    checkPositive('risk', values.status === 'closed' ? 'Risk amount' : 'Risk amount', values.status === 'closed');

    if (values.status === 'closed') {
      checkPositive('exit', 'Exit price', true);
      const rawPnl = String(values.pnl ?? '').trim();
      if (!rawPnl) next.pnl = 'Add the profit or loss. Use a minus sign for a loss.';
      else if (!Number.isFinite(Number(rawPnl))) next.pnl = 'Profit / loss must be a number.';
    }
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving || processing) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setFormError('Please fix the highlighted fields before saving.');
      const first = firstErrorKey(nextErrors);
      window.requestAnimationFrame(() => {
        formRef.current?.querySelector(`[data-field="${first}"]`)?.focus();
      });
      return;
    }

    const closed = values.status === 'closed';
    const pair = values.pair === 'OTHER' ? values.customPair.trim().toUpperCase().replace(/\s+/g, '') : values.pair;
    const payload = {
      pair,
      direction: values.direction,
      status: values.status,
      date: values.date,
      entry: Number(values.entry),
      stop: values.stop === '' ? null : Number(values.stop),
      target: values.target === '' ? null : Number(values.target),
      exit: closed ? Number(values.exit) : null,
      risk: values.risk === '' ? null : Number(values.risk),
      pnl: closed ? Number(values.pnl) : null,
      setup: values.setup,
      timeframe: values.timeframe,
      session: values.session,
      confidence: Number(values.confidence),
      mood: values.mood,
      followedPlan: Boolean(values.followedPlan),
      thesis: values.thesis.trim(),
      review: values.review.trim(),
      tags: Array.from(new Set(values.tags.split(',').map((tag) => tag.trim()).filter(Boolean))).slice(0, 8),
      screenshots: shots.map((shot) => shot.src),
    };

    setSaving(true);
    setFormError('');
    try {
      await onSubmit(payload);
    } catch (err) {
      setFormError(err.message || 'Could not save this trade. Try again.');
      setSaving(false);
    }
  };

  const errorText = (field) => (errors[field] ? <span className="field-error" role="alert">{errors[field]}</span> : null);
  const fieldClass = (field, extra = '') => `field ${extra} ${errors[field] ? 'has-error' : ''}`.trim();

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section className="trade-modal" role="dialog" aria-modal="true" aria-labelledby="trade-form-title">
        <header className="modal-head">
          <div>
            <span className="eyebrow">{editing ? 'Edit record' : 'New record'}</span>
            <h2 id="trade-form-title">{editing ? 'Refine the entry.' : 'Write it down.'}</h2>
            <p>{editing ? 'Update the numbers, the story, or the chart.' : 'A trade you did not record is a lesson you will pay for twice.'}</p>
          </div>
          <button type="button" className="icon-btn modal-close" onClick={onClose} disabled={saving} aria-label="Close form">
            <X size={20} />
          </button>
        </header>

        <form onSubmit={handleSubmit} noValidate ref={formRef}>
          <div className="modal-body">
            {formError ? (
              <div className="form-alert" role="alert">
                <AlertCircle size={17} />
                <span>{formError}</span>
              </div>
            ) : null}

            <section className="form-section">
              <div className="form-section-head">
                <span className="section-no">01</span>
                <div>
                  <h3>The position</h3>
                  <p>What you traded, which way, and how it ended.</p>
                </div>
              </div>

              <div className="form-grid three">
                <label className={fieldClass('pair')}>
                  <span className="field-label">Instrument</span>
                  <select data-field="pair" value={values.pair} onChange={(e) => update('pair', e.target.value)}>
                    {PAIRS.map((pair) => (
                      <option key={pair.symbol} value={pair.symbol}>
                        {pair.symbol} · {pair.name}
                      </option>
                    ))}
                    <option value="OTHER">Other / custom pair…</option>
                  </select>
                  {errorText('pair')}
                </label>

                <div className="field" role="group" aria-labelledby="direction-label">
                  <span className="field-label" id="direction-label">Direction</span>
                  <div className="toggle-pair">
                    <button
                      type="button"
                      className={`toggle-btn toggle-long ${values.direction === 'long' ? 'active' : ''}`}
                      onClick={() => update('direction', 'long')}
                      aria-pressed={values.direction === 'long'}
                    >
                      <TrendingUp size={16} />
                      Long
                    </button>
                    <button
                      type="button"
                      className={`toggle-btn toggle-short ${values.direction === 'short' ? 'active' : ''}`}
                      onClick={() => update('direction', 'short')}
                      aria-pressed={values.direction === 'short'}
                    >
                      <TrendingDown size={16} />
                      Short
                    </button>
                  </div>
                </div>

                <div className="field" role="group" aria-labelledby="status-label">
                  <span className="field-label" id="status-label">Status</span>
                  <div className="toggle-pair">
                    <button
                      type="button"
                      className={`toggle-btn ${values.status === 'open' ? 'active active-neutral' : ''}`}
                      onClick={() => update('status', 'open')}
                      aria-pressed={values.status === 'open'}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      className={`toggle-btn ${values.status === 'closed' ? 'active active-neutral' : ''}`}
                      onClick={() => update('status', 'closed')}
                      aria-pressed={values.status === 'closed'}
                    >
                      Closed
                    </button>
                  </div>
                </div>
              </div>

              {values.pair === 'OTHER' ? (
                <div className="form-grid three">
                  <label className={fieldClass('customPair')}>
                    <span className="field-label">Custom symbol</span>
                    <input
                      data-field="customPair"
                      type="text"
                      value={values.customPair}
                      onChange={(e) => update('customPair', e.target.value.toUpperCase())}
                      placeholder="e.g. GER40"
                      maxLength={16}
                      autoCapitalize="characters"
                      autoComplete="off"
                    />
                    {errorText('customPair')}
                  </label>
                </div>
              ) : null}

              <div className={`form-grid ${values.status === 'closed' ? 'four' : 'three'}`}>
                <label className={fieldClass('entry')}>
                  <span className="field-label">Entry price</span>
                  <input
                    data-field="entry"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    value={values.entry}
                    onChange={(e) => update('entry', e.target.value)}
                    placeholder="0.00"
                  />
                  {errorText('entry')}
                </label>
                <label className={fieldClass('stop')}>
                  <span className="field-label">Stop loss <small>optional</small></span>
                  <input
                    data-field="stop"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    value={values.stop}
                    onChange={(e) => update('stop', e.target.value)}
                    placeholder="0.00"
                  />
                  {errorText('stop')}
                </label>
                <label className={fieldClass('target')}>
                  <span className="field-label">Take profit <small>optional</small></span>
                  <input
                    data-field="target"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    value={values.target}
                    onChange={(e) => update('target', e.target.value)}
                    placeholder="0.00"
                  />
                  {errorText('target')}
                </label>
                {values.status === 'closed' ? (
                  <label className={fieldClass('exit')}>
                    <span className="field-label">Exit price</span>
                    <input
                      data-field="exit"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={values.exit}
                      onChange={(e) => update('exit', e.target.value)}
                      placeholder="0.00"
                    />
                    {errorText('exit')}
                  </label>
                ) : null}
              </div>

              <div className={`form-grid ${values.status === 'closed' ? 'three' : 'three'}`}>
                <label className={fieldClass('risk')}>
                  <span className="field-label">Risk amount <small>{settings.currency}</small></span>
                  <input
                    data-field="risk"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    value={values.risk}
                    onChange={(e) => update('risk', e.target.value)}
                    placeholder="0.00"
                  />
                  {errorText('risk')}
                  <span className={`field-hint ${overGuard ? 'is-warning' : ''}`}>
                    {overGuard && guardAmount > 0
                      ? `Above your ${settings.maxRiskPct}% guard (${formatMoney(guardAmount, settings.currency)}).`
                      : guardAmount > 0
                        ? `Your guard: ${settings.maxRiskPct}% = ${formatMoney(guardAmount, settings.currency)}.`
                        : 'The amount you lose if the stop is hit.'}
                  </span>
                </label>

                {values.status === 'closed' ? (
                  <label className={fieldClass('pnl')}>
                    <span className="field-label">Profit / loss <small>{settings.currency}</small></span>
                    <input
                      data-field="pnl"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={values.pnl}
                      onChange={(e) => update('pnl', e.target.value)}
                      placeholder="e.g. -100 or 240"
                    />
                    {errorText('pnl')}
                    <span className="field-hint">Use a minus sign for a loss. Zero means break-even.</span>
                  </label>
                ) : null}

                <div className={`calc-preview ${values.status === 'open' ? 'span-2' : ''}`} aria-live="polite">
                  <div className="calc-tile">
                    <span>Planned R:R</span>
                    <strong>{plannedRR ? `1 : ${plannedRR.toFixed(2)}` : '—'}</strong>
                  </div>
                  {values.status === 'closed' ? (
                    <div className="calc-tile">
                      <span>Realised</span>
                      <strong className={realisedR === null ? '' : toneClass(realisedR)}>{realisedR === null ? '—' : formatR(realisedR)}</strong>
                    </div>
                  ) : (
                    <div className="calc-tile calc-tile-note">
                      <span>Open trade</span>
                      <strong>Exit and P&amp;L come later</strong>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="form-section">
              <div className="form-section-head">
                <span className="section-no">02</span>
                <div>
                  <h3>The read</h3>
                  <p>Context turns a number into a pattern.</p>
                </div>
              </div>

              <div className="form-grid three">
                <label className="field">
                  <span className="field-label">{values.status === 'closed' ? 'Date closed' : 'Date opened'}</span>
                  <input data-field="date" type="date" value={values.date} onChange={(e) => update('date', e.target.value)} />
                  {errorText('date')}
                </label>
                <label className="field">
                  <span className="field-label">Setup / playbook</span>
                  <select value={values.setup} onChange={(e) => update('setup', e.target.value)}>
                    {SETUPS.map((setup) => (
                      <option key={setup} value={setup}>{setup}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">Timeframe</span>
                  <select value={values.timeframe} onChange={(e) => update('timeframe', e.target.value)}>
                    {TIMEFRAMES.map((tf) => (
                      <option key={tf} value={tf}>{tf}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="form-grid three">
                <label className="field">
                  <span className="field-label">Session</span>
                  <select value={values.session} onChange={(e) => update('session', e.target.value)}>
                    {SESSION_OPTIONS.map((session) => (
                      <option key={session} value={session}>{session}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span className="field-label">State of mind</span>
                  <select value={values.mood} onChange={(e) => update('mood', e.target.value)}>
                    {MOODS.map((mood) => (
                      <option key={mood} value={mood}>{mood}</option>
                    ))}
                  </select>
                </label>
                <div className="field" role="group" aria-labelledby="confidence-label">
                  <span className="field-label" id="confidence-label">Conviction before entry</span>
                  <div className="confidence-row">
                    {[1, 2, 3, 4, 5].map((level) => (
                      <button
                        type="button"
                        key={level}
                        className={`confidence-btn ${Number(values.confidence) === level ? 'active' : ''}`}
                        onClick={() => update('confidence', level)}
                        aria-pressed={Number(values.confidence) === level}
                        aria-label={`Conviction ${level} of 5`}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                  <div className="confidence-scale" aria-hidden="true">
                    <span>Unsure</span>
                    <span>Certain</span>
                  </div>
                </div>
              </div>

              <div className="form-grid two">
                <div className="field" role="group" aria-labelledby="plan-label">
                  <span className="field-label" id="plan-label">Did you follow your plan?</span>
                  <div className="toggle-pair">
                    <button
                      type="button"
                      className={`toggle-btn plan-yes ${values.followedPlan ? 'active' : ''}`}
                      onClick={() => update('followedPlan', true)}
                      aria-pressed={values.followedPlan}
                    >
                      <Check size={16} />
                      Yes, by the book
                    </button>
                    <button
                      type="button"
                      className={`toggle-btn plan-no ${!values.followedPlan ? 'active' : ''}`}
                      onClick={() => update('followedPlan', false)}
                      aria-pressed={!values.followedPlan}
                    >
                      <X size={16} />
                      No, I broke a rule
                    </button>
                  </div>
                </div>
                <label className="field">
                  <span className="field-label">Tags <small>comma separated</small></span>
                  <input
                    type="text"
                    value={values.tags}
                    onChange={(e) => update('tags', e.target.value)}
                    placeholder="A+ setup, News, Patience"
                    maxLength={200}
                  />
                </label>
              </div>
            </section>

            <section className="form-section">
              <div className="form-section-head">
                <span className="section-no">03</span>
                <div>
                  <h3>The chart</h3>
                  <p>Attach up to {MAX_SHOTS} screenshots of the setup, entry or result.</p>
                </div>
              </div>

              {shots.length > 0 ? (
                <div className="shot-grid">
                  {shots.map((shot, index) => (
                    <div className="shot-tile" key={`${shot.src.slice(0, 40)}-${index}`}>
                      <img src={shot.src} alt={`Setup screenshot ${index + 1}`} />
                      <span className="shot-badge">{index === 0 ? 'Cover' : `#${index + 1}`}</span>
                      <button
                        type="button"
                        className="shot-remove"
                        onClick={() => removeShot(index)}
                        aria-label={`Remove screenshot ${index + 1}`}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              {shots.length < MAX_SHOTS ? (
                <div
                  className={`dropzone ${dragActive ? 'is-dragging' : ''} ${processing ? 'is-busy' : ''}`}
                  onClick={() => !processing && fileInputRef.current?.click()}
                  onKeyDown={(event) => {
                    if ((event.key === 'Enter' || event.key === ' ') && !processing) {
                      event.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragActive(false);
                    addFiles(event.dataTransfer.files);
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label="Add setup screenshots"
                >
                  <span className="dropzone-icon">
                    {processing ? <LoaderCircle size={24} className="spin" /> : dragActive ? <ImagePlus size={24} /> : <UploadCloud size={24} />}
                  </span>
                  <div className="dropzone-copy">
                    <strong>{processing ? 'Preparing your chart…' : 'Drop screenshots here, or tap to choose'}</strong>
                    <span>PNG, JPG or WebP · {MAX_SHOTS - shots.length} {MAX_SHOTS - shots.length === 1 ? 'slot' : 'slots'} left · resized on this device</span>
                  </div>
                  <span className="btn btn-ghost btn-sm dropzone-btn">Choose images</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    className="sr-only"
                    onChange={(event) => addFiles(event.target.files)}
                    tabIndex={-1}
                  />
                </div>
              ) : (
                <div className="shot-limit-note">
                  <ImagePlus size={16} />
                  <span>Four screenshots attached. Remove one to add another.</span>
                </div>
              )}
            </section>

            <section className="form-section">
              <div className="form-section-head">
                <span className="section-no">04</span>
                <div>
                  <h3>The story</h3>
                  <p>Future you will read this. Make it useful.</p>
                </div>
              </div>
              <div className="form-grid two">
                <label className="field">
                  <span className="field-label">Why I entered <small>thesis</small></span>
                  <textarea
                    rows={4}
                    value={values.thesis}
                    onChange={(e) => update('thesis', e.target.value)}
                    placeholder="What did you see? Where was price, and why did you pull the trigger?"
                    maxLength={4000}
                  />
                </label>
                <label className="field">
                  <span className="field-label">What I saw / lesson <small>review</small></span>
                  <textarea
                    rows={4}
                    value={values.review}
                    onChange={(e) => update('review', e.target.value)}
                    placeholder="How did you manage it? What would you repeat or change?"
                    maxLength={4000}
                  />
                </label>
              </div>
            </section>
          </div>

          <footer className="modal-foot">
            <span className="modal-foot-note">
              <LockKeyhole size={14} />
              Saved to this computer
            </span>
            <div className="modal-foot-actions">
              <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="btn btn-gold" disabled={saving || processing}>
                {saving ? <LoaderCircle size={17} className="spin" /> : <Save size={17} />}
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Add to journal'}
              </button>
            </div>
          </footer>
        </form>
      </section>
    </div>
  );
}
