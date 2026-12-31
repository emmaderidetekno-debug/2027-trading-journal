import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Check,
  CheckCircle2,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { PageIntro } from '../components/Common.jsx';
import { CALC_INSTRUMENTS, CHECKLIST_ITEMS, CURRENCIES } from '../data/constants.js';
import { formatMoney, formatNumber, formatPct, formatR, todayISO, toneClass } from '../utils/format.js';

function stopDistanceLabel(value) {
  const abs = Math.abs(value);
  if (abs < 0.01) return 5;
  if (abs < 1) return 4;
  if (abs < 100) return 3;
  return 2;
}

function PreTradeRitual() {
  const storageKey = `sdfx-ritual-${todayISO()}`;
  const [checked, setChecked] = useState(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((id) => CHECKLIST_ITEMS.some((item) => item.id === id)) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(checked));
    } catch {
      // The ritual still works for this visit if storage is unavailable.
    }
  }, [checked, storageKey]);

  const toggle = (id) => {
    setChecked((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };
  const reset = () => setChecked([]);
  const total = CHECKLIST_ITEMS.length;
  const done = checked.length;
  const ready = done === total;

  return (
    <section className="card span-xl-5 ritual-card">
      <div className="card-head">
        <div>
          <span className="eyebrow">Before you click buy or sell</span>
          <h3>The pre-trade ritual</h3>
        </div>
        <span className={`ritual-count ${ready ? 'ready' : ''}`}>{done}/{total}</span>
      </div>
      <div className="ritual-progress" aria-hidden="true">
        <span style={{ width: `${(done / total) * 100}%` }} />
      </div>
      <div className="ritual-list">
        {CHECKLIST_ITEMS.map((item) => {
          const isDone = checked.includes(item.id);
          return (
            <button
              type="button"
              key={item.id}
              className={`ritual-item ${isDone ? 'done' : ''}`}
              onClick={() => toggle(item.id)}
              aria-pressed={isDone}
            >
              <span className="ritual-check">{isDone ? <Check size={15} strokeWidth={2.8} /> : null}</span>
              <span className="ritual-copy">
                <strong>{item.text}</strong>
                <small>{item.hint}</small>
              </span>
            </button>
          );
        })}
      </div>
      <div className={`ritual-verdict ${ready ? 'is-ready' : ''}`} aria-live="polite">
        {ready ? <CheckCircle2 size={18} /> : <ShieldCheck size={18} />}
        <div>
          <strong>{ready ? 'Clear to execute.' : `${total - done} ${total - done === 1 ? 'check' : 'checks'} left. No rush.`}</strong>
          <span>{ready ? 'The trade has passed every check. Now let the plan do the work.' : 'A skipped check is a discount on your edge.'}</span>
        </div>
        {done > 0 ? (
          <button type="button" className="text-link ritual-reset" onClick={reset}>Reset</button>
        ) : null}
      </div>
    </section>
  );
}

export default function RiskDesk({ settings, onSaveSettings, onChangeCode, onLock, isOwner = true }) {
  const currency = settings.currency;
  const guardAmount = Number(settings.startingBalance) * Number(settings.maxRiskPct) / 100;

  /* ----------------------------- Risk Architect ---------------------------- */
  const [calc, setCalc] = useState(() => ({
    symbol: 'XAUUSD',
    balance: settings.currency === 'USD' ? String(settings.startingBalance) : '',
    riskPct: String(settings.maxRiskPct),
    entry: '',
    stop: '',
    target: '',
  }));

  const instrument = CALC_INSTRUMENTS.find((item) => item.symbol === calc.symbol) || CALC_INSTRUMENTS[0];
  const balance = Number(calc.balance);
  const riskPct = Number(calc.riskPct);
  const entry = Number(calc.entry);
  const stop = Number(calc.stop);
  const targetRaw = String(calc.target).trim();
  const target = Number(calc.target);
  const hasBudget = Number.isFinite(balance) && balance > 0 && Number.isFinite(riskPct) && riskPct > 0 && riskPct <= 100;
  const hasPrices = Number.isFinite(entry) && entry > 0 && Number.isFinite(stop) && stop > 0;
  const riskAmount = hasBudget ? (balance * riskPct) / 100 : null;
  const stopDistance = hasPrices ? Math.abs(entry - stop) : null;
  const direction = hasPrices ? (stop < entry ? 'long' : 'short') : null;

  let issue = '';
  if (hasPrices) {
    if (entry === stop) {
      issue = 'Stop loss cannot equal the entry price.';
    } else if (targetRaw !== '' && (!Number.isFinite(target) || target <= 0)) {
      issue = 'Take profit must be a number above zero.';
    } else if (targetRaw !== '' && direction === 'long' && target <= entry) {
      issue = 'For a long trade, take profit must sit above the entry.';
    } else if (targetRaw !== '' && direction === 'short' && target >= entry) {
      issue = 'For a short trade, take profit must sit below the entry.';
    }
  }

  let riskPerLot = null;
  let rawLots = null;
  let lots = null;
  let tooSmall = false;
  let units = null;
  let rr = null;
  let reward = null;
  let breakEven = null;

  if (hasBudget && hasPrices && !issue) {
    riskPerLot = instrument.kind === 'usdQuote'
      ? (stopDistance * instrument.contractSize) / entry
      : stopDistance * instrument.contractSize;
    rawLots = riskAmount / riskPerLot;
    const step = instrument.step || 0.01;
    lots = Math.floor((rawLots + 1e-9) / step) * step;
    tooSmall = rawLots < step - 1e-9;
    if (tooSmall) lots = 0;
    units = lots * instrument.contractSize;
    if (targetRaw !== '' && target > 0) {
      rr = Math.abs(target - entry) / stopDistance;
      reward = riskAmount * rr;
      breakEven = 1 / (1 + rr);
    }
  }

  const hasResult = hasBudget && hasPrices && !issue;
  const updateCalc = (field, value) => setCalc((prev) => ({ ...prev, [field]: value }));

  const loadExample = () => {
    setCalc({
      symbol: 'XAUUSD',
      balance: String(settings.currency === 'USD' ? settings.startingBalance : 10000),
      riskPct: String(settings.maxRiskPct),
      entry: '3362.40',
      stop: '3353.80',
      target: '3384.80',
    });
  };

  const resetCalc = () => {
    setCalc({
      symbol: calc.symbol,
      balance: settings.currency === 'USD' ? String(settings.startingBalance) : '',
      riskPct: String(settings.maxRiskPct),
      entry: '',
      stop: '',
      target: '',
    });
  };

  const calcEmptyMessage = !hasBudget
    ? 'Add your account balance and the percentage you are willing to risk.'
    : !hasPrices
      ? 'Add an entry and a stop loss to size the position. Add a target to see the reward and break-even win rate.'
      : '';

  /* ------------------------------- Settings -------------------------------- */
  const [settingsForm, setSettingsForm] = useState({
    startingBalance: String(settings.startingBalance),
    currency: settings.currency,
    maxRiskPct: String(settings.maxRiskPct),
  });
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [settingsError, setSettingsError] = useState('');

  useEffect(() => {
    setSettingsForm({
      startingBalance: String(settings.startingBalance),
      currency: settings.currency,
      maxRiskPct: String(settings.maxRiskPct),
    });
  }, [settings]);

  const handleSaveSettings = async (event) => {
    event.preventDefault();
    setSettingsError('');
    const nextBalance = Number(settingsForm.startingBalance);
    const nextRisk = Number(settingsForm.maxRiskPct);
    if (!Number.isFinite(nextBalance) || nextBalance <= 0) {
      setSettingsError('Starting balance must be a number above zero.');
      return;
    }
    if (!Number.isFinite(nextRisk) || nextRisk <= 0 || nextRisk > 100) {
      setSettingsError('Risk per trade must be between 0.1% and 100%.');
      return;
    }
    setSettingsBusy(true);
    try {
      await onSaveSettings({ startingBalance: nextBalance, currency: settingsForm.currency, maxRiskPct: nextRisk });
    } catch (err) {
      setSettingsError(err.message || 'Could not save settings. Try again.');
    } finally {
      setSettingsBusy(false);
    }
  };

  /* ------------------------------- The vault ------------------------------- */
  const [codeForm, setCodeForm] = useState({ code: '', confirm: '' });
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeError, setCodeError] = useState('');

  const handleChangeCode = async (event) => {
    event.preventDefault();
    setCodeError('');
    const code = codeForm.code.trim().toUpperCase();
    const confirm = codeForm.confirm.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{6,64}$/.test(code)) {
      setCodeError('Use 6–64 characters: letters, numbers or dashes.');
      return;
    }
    if (code !== confirm) {
      setCodeError('The two codes do not match.');
      return;
    }
    setCodeBusy(true);
    try {
      await onChangeCode(code);
      setCodeForm({ code: '', confirm: '' });
    } catch (err) {
      setCodeError(err.message || 'Could not update the access code. Try again.');
    } finally {
      setCodeBusy(false);
    }
  };

  return (
    <div className="page page-enter">
      <PageIntro
        eyebrow="Risk desk"
        title="Protect the capital. The profit follows."
        subtitle="Size the position, finish the ritual, and keep your rules where you can see them before the session opens."
      />

      <div className="dash-grid">
        <section className="card span-xl-7 calc-card">
          <div className="card-head calc-head">
            <div>
              <span className="eyebrow">Position sizer</span>
              <h3>Risk Architect</h3>
            </div>
            <div className="calc-tools">
              <button type="button" className="text-link" onClick={loadExample}>Gold example</button>
              <button type="button" className="icon-btn icon-btn-sm" onClick={resetCalc} aria-label="Reset calculator" title="Reset calculator">
                <RotateCcw size={15} />
              </button>
            </div>
          </div>

          <div className="form-grid three">
            <label className="field">
              <span className="field-label">Instrument</span>
              <select value={calc.symbol} onChange={(event) => setCalc((prev) => ({ ...prev, symbol: event.target.value, entry: '', stop: '', target: '' }))}>
                {CALC_INSTRUMENTS.map((item) => (
                  <option key={item.symbol} value={item.symbol}>{item.symbol} · {item.label}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Account balance <small>USD</small></span>
              <input type="number" inputMode="decimal" step="any" min="0" value={calc.balance} onChange={(event) => updateCalc('balance', event.target.value)} placeholder="10000" />
            </label>
            <label className="field">
              <span className="field-label">Risk per trade <small>%</small></span>
              <input type="number" inputMode="decimal" step="any" min="0" value={calc.riskPct} onChange={(event) => updateCalc('riskPct', event.target.value)} placeholder="1.5" />
            </label>
          </div>

          <div className="form-grid three">
            <label className="field">
              <span className="field-label">Entry price</span>
              <input type="number" inputMode="decimal" step="any" value={calc.entry} onChange={(event) => updateCalc('entry', event.target.value)} placeholder="0.00" />
            </label>
            <label className="field">
              <span className="field-label">Stop loss</span>
              <input type="number" inputMode="decimal" step="any" value={calc.stop} onChange={(event) => updateCalc('stop', event.target.value)} placeholder="0.00" />
            </label>
            <label className="field">
              <span className="field-label">Take profit <small>optional</small></span>
              <input type="number" inputMode="decimal" step="any" value={calc.target} onChange={(event) => updateCalc('target', event.target.value)} placeholder="0.00" />
            </label>
          </div>

          <div className="calc-result" aria-live="polite">
            {issue ? (
              <div className="calc-issue" role="alert">
                <AlertTriangle size={19} />
                <div>
                  <strong>Check the price levels.</strong>
                  <span>{issue}</span>
                </div>
              </div>
            ) : !hasResult ? (
              <div className="calc-placeholder">
                <span className="calc-placeholder-icon"><Calculator size={22} /></span>
                <div>
                  <strong>Your position size will appear here.</strong>
                  <span>{calcEmptyMessage || 'Fill in the fields above to plan the trade.'}</span>
                </div>
              </div>
            ) : (
              <>
                <div className="calc-verdict">
                  <span className={`side-pill ${direction}`}>{direction === 'long' ? 'Long' : 'Short'}</span>
                  {tooSmall ? (
                    <div>
                      <strong>Too small for {instrument.step.toFixed(2)} lots.</strong>
                      <span>
                        Your risk budget buys {rawLots.toFixed(3)} lots. One lot risks about {formatMoney(riskPerLot, 'USD')} at this stop.
                      </span>
                    </div>
                  ) : (
                    <div>
                      <strong>{direction === 'long' ? 'Buy' : 'Sell'} {lots.toFixed(2)} lots of {instrument.symbol}</strong>
                      <span>Rounded down to the nearest {instrument.step.toFixed(2)} lot. One lot risks about {formatMoney(riskPerLot, 'USD')} at this stop.</span>
                    </div>
                  )}
                </div>

                <div className="calc-tiles">
                  <div>
                    <span>Risk amount</span>
                    <strong className="neg">{formatMoney(riskAmount, 'USD')}</strong>
                  </div>
                  <div>
                    <span>Position size</span>
                    <strong>{lots.toFixed(2)} <small>lots</small></strong>
                  </div>
                  <div>
                    <span>Units</span>
                    <strong>{formatNumber(units, 2)} <small>{instrument.unit}</small></strong>
                  </div>
                  <div>
                    <span>Stop distance</span>
                    <strong>{formatNumber(stopDistance, stopDistanceLabel(stopDistance))}</strong>
                  </div>
                </div>

                {rr ? (
                  <div className="calc-plan">
                    <div>
                      <span>Planned R:R</span>
                      <strong>1 : {rr.toFixed(2)}</strong>
                    </div>
                    <div>
                      <span>Potential reward</span>
                      <strong className="pos">{formatMoney(reward, 'USD', { sign: true })}</strong>
                    </div>
                    <div>
                      <span>Break-even win rate</span>
                      <strong>{formatPct(breakEven)}</strong>
                    </div>
                    <p>You need to win more than {formatPct(breakEven)} of trades at this reward-to-risk to break even before costs.</p>
                  </div>
                ) : (
                  <p className="calc-plan-hint">Add a take profit above to see the planned R:R and the win rate you need to break even.</p>
                )}
              </>
            )}
          </div>

          <p className="calc-footnote">
            Indicative sizing in USD using common contract sizes: XAUUSD 100 oz per lot, XAGUSD 5,000 oz, forex 100,000 units, BTC and ETH 1 coin. Brokers can differ, so confirm the contract specification before you trade.
          </p>
        </section>

        <PreTradeRitual />

        <section className="card span-xl-7 settings-card">
          <div className="card-head">
            <div>
              <span className="eyebrow">Your ledger, your rules</span>
              <h3>Journal settings</h3>
            </div>
            <span className="soft-badge">Guard: {formatMoney(guardAmount, currency)} / trade</span>
          </div>
          <form onSubmit={handleSaveSettings} noValidate>
            {settingsError ? (
              <div className="form-alert" role="alert">
                <AlertTriangle size={16} />
                <span>{settingsError}</span>
              </div>
            ) : null}
            <div className="form-grid three">
              <label className="field">
                <span className="field-label">Starting balance</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={settingsForm.startingBalance}
                  onChange={(event) => setSettingsForm((prev) => ({ ...prev, startingBalance: event.target.value }))}
                />
                <span className="field-hint">Used for return %, drawdown and your risk guard.</span>
              </label>
              <label className="field">
                <span className="field-label">Display currency</span>
                <select value={settingsForm.currency} onChange={(event) => setSettingsForm((prev) => ({ ...prev, currency: event.target.value }))}>
                  {CURRENCIES.map((item) => (
                    <option key={item.code} value={item.code}>{item.label}</option>
                  ))}
                </select>
                <span className="field-hint">Changes labels only. Amounts you already logged are not converted.</span>
              </label>
              <label className="field">
                <span className="field-label">Max risk per trade <small>%</small></span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  max="100"
                  value={settingsForm.maxRiskPct}
                  onChange={(event) => setSettingsForm((prev) => ({ ...prev, maxRiskPct: event.target.value }))}
                />
                <span className="field-hint">The guard shown on the trade form and in the ritual.</span>
              </label>
            </div>
            <div className="settings-actions">
              <span className="field-hint">These settings are saved with your journal on this computer.</span>
              <button type="submit" className="btn btn-gold" disabled={settingsBusy}>
                {settingsBusy ? <LoaderCircle size={17} className="spin" /> : <Save size={17} />}
                {settingsBusy ? 'Saving…' : 'Save settings'}
              </button>
            </div>
          </form>
        </section>

        {isOwner ? (
        <section className="card span-xl-5 vault-card">
          <div className="card-head">
            <div>
              <span className="eyebrow">The vault</span>
              <h3>Access code</h3>
            </div>
            <span className="vault-icon"><KeyRound size={17} /></span>
          </div>
          <p className="vault-copy">
            Your journal opens with one code. Change it here if the old one has been seen. Updating the code signs out other devices; this one stays signed in.
          </p>
          <form onSubmit={handleChangeCode} noValidate>
            {codeError ? (
              <div className="form-alert" role="alert">
                <AlertTriangle size={16} />
                <span>{codeError}</span>
              </div>
            ) : null}
            <div className="form-grid two">
              <label className="field">
                <span className="field-label">New access code</span>
                <input
                  type="text"
                  value={codeForm.code}
                  onChange={(event) => setCodeForm((prev) => ({ ...prev, code: event.target.value.toUpperCase() }))}
                  placeholder="6–64 letters, numbers or dashes"
                  autoComplete="new-password"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={64}
                />
              </label>
              <label className="field">
                <span className="field-label">Repeat the code</span>
                <input
                  type="text"
                  value={codeForm.confirm}
                  onChange={(event) => setCodeForm((prev) => ({ ...prev, confirm: event.target.value.toUpperCase() }))}
                  placeholder="Type it once more"
                  autoComplete="new-password"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={64}
                />
              </label>
            </div>
            <div className="vault-actions">
              <button type="submit" className="btn btn-ghost" disabled={codeBusy}>
                {codeBusy ? <LoaderCircle size={16} className="spin" /> : <KeyRound size={16} />}
                {codeBusy ? 'Updating…' : 'Update access code'}
              </button>
              <button type="button" className="btn btn-ghost btn-danger-ghost" onClick={onLock}>
                <LockKeyhole size={15} />
                Lock journal
              </button>
            </div>
          </form>
          <p className="vault-foot">The current code is kept in <code>data/ACCESS-CODE.txt</code> on the server.</p>
        </section>
        ) : null}

        <section className="card trader-code span-xl-12">
          <div className="trader-code-head">
            <span className="eyebrow">Read this before the session</span>
            <h3>The trader&apos;s code</h3>
          </div>
          <ol className="code-list">
            <li>
              <span>01</span>
              <p>Never risk more than <strong>{settings.maxRiskPct}%</strong> of the account on one idea.<small>{formatMoney(guardAmount, currency)} is the ceiling at the current balance.</small></p>
            </li>
            <li>
              <span>02</span>
              <p>The stop is placed <strong>before</strong> the entry, not after the pain.<small>If the stop is not clear, the trade is not ready.</small></p>
            </li>
            <li>
              <span>03</span>
              <p>Every trade gets a <strong>chart, a reason and a review</strong>.<small>No screenshot, no story? Then it is a gamble, not a setup.</small></p>
            </li>
          </ol>
          <p className="trader-code-quote">“Amateurs ask how much they can make. Professionals ask how much they can lose.”</p>
        </section>
      </div>
    </div>
  );
}
