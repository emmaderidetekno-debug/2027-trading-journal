import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import { BrandLockup } from './Brand.jsx';

const MODE_COPY = {
  signin: {
    eyebrow: 'Member access',
    title: 'Welcome back, trader.',
    lead: 'Sign in to open your private ledger.',
    submit: 'Open my ledger',
  },
  register: {
    eyebrow: 'New member',
    title: 'Start your ledger today.',
    lead: 'Create your account. Your first trade is free. After that, KES 50 a month keeps your storage.',
    submit: 'Create my account',
  },
  owner: {
    eyebrow: 'Owner access',
    title: 'Welcome back, Derrick.',
    lead: 'Enter the master access code to open the owner journal and member payments.',
    submit: 'Open the owner journal',
  },
};

export default function LoginScreen({ onOwnerLogin, onMemberLogin, onRegister }) {
  const [mode, setMode] = useState('signin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const copy = MODE_COPY[mode];

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setVisible(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (mode === 'owner') {
      const clean = code.trim();
      if (!clean) {
        setError('Enter your access code to open the journal.');
        return;
      }
      setBusy(true);
      try {
        await onOwnerLogin(clean);
      } catch (err) {
        setError(err.message || 'Could not open the journal. Check the code and try again.');
        setBusy(false);
      }
      return;
    }

    const cleanUser = username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(cleanUser)) {
      setError('Username must be 3–20 characters: letters, numbers or underscore.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'register') await onRegister(cleanUser, password);
      else await onMemberLogin(cleanUser, password);
    } catch (err) {
      setError(err.message || 'Could not open the journal. Try again.');
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <section className="login-story">
        <div className="login-story-top">
          <BrandLockup />
        </div>

        <div className="login-story-main">
          <span className="eyebrow light">Private trading journal</span>
          <h1>
            Your edge,
            <br />
            <em>recorded.</em>
          </h1>
          <p>
            Every setup. Every screenshot. Every lesson. One private ledger that turns your trading history into a clear
            picture of what actually works.
          </p>
          <ul className="login-points">
            <li>
              <span><ImageIcon size={17} /></span>
              Setup screenshots, kept beside the numbers.
            </li>
            <li>
              <span><TrendingUp size={17} /></span>
              Equity, expectancy and drawdown at a glance.
            </li>
            <li>
              <span><ShieldCheck size={17} /></span>
              Your records stay private to your own account.
            </li>
          </ul>
        </div>

        <div className="login-story-foot">
          <span>ST. DERRICK&apos;S FX</span>
          <span>Est. 2026 · The Trader&apos;s Ledger</span>
        </div>
        <div className="login-watermark" aria-hidden="true">SD</div>
        <div className="login-candle login-candle-one" aria-hidden="true" />
        <div className="login-candle login-candle-two" aria-hidden="true" />
        <div className="login-candle login-candle-three" aria-hidden="true" />
      </section>

      <section className="login-panel">
        <form className="login-card" onSubmit={handleSubmit} noValidate>
          <span className="login-lock">
            {mode === 'owner' ? <KeyRound size={18} /> : mode === 'register' ? <UserPlus size={18} /> : <LockKeyhole size={18} />}
          </span>
          <span className="eyebrow">{copy.eyebrow}</span>
          <h2>{copy.title}</h2>
          <p className="login-lead">{copy.lead}</p>

          {mode !== 'owner' ? (
            <div className="login-tabs" role="tablist" aria-label="Member account">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                className={mode === 'signin' ? 'active' : ''}
                onClick={() => switchMode('signin')}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={mode === 'register' ? 'active' : ''}
                onClick={() => switchMode('register')}
              >
                Create account
              </button>
            </div>
          ) : null}

          {error ? (
            <div className="form-alert" role="alert">
              <AlertCircle size={17} />
              <span>{error}</span>
            </div>
          ) : null}

          {mode === 'owner' ? (
            <label className="field login-field">
              <span className="field-label">Master access code</span>
              <span className="login-input-wrap">
                <input
                  type={visible ? 'text' : 'password'}
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.toUpperCase());
                    if (error) setError('');
                  }}
                  placeholder="SDX-XXXX-XXXX-XXXX"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={64}
                  autoFocus
                  aria-invalid={Boolean(error)}
                />
                <button
                  type="button"
                  className="login-eye"
                  onClick={() => setVisible((prev) => !prev)}
                  aria-label={visible ? 'Hide access code' : 'Show access code'}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>
          ) : (
            <>
              <label className="field login-field">
                <span className="field-label">Username</span>
                <input
                  type="text"
                  value={username}
                  onChange={(event) => {
                    setUsername(event.target.value.toLowerCase().replace(/\s+/g, ''));
                    if (error) setError('');
                  }}
                  placeholder="your_trader_name"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={20}
                  autoFocus
                  aria-invalid={Boolean(error)}
                />
              </label>
              <label className="field login-field">
                <span className="field-label">Password</span>
                <span className="login-input-wrap">
                  <input
                    type={visible ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      if (error) setError('');
                    }}
                    placeholder="At least 6 characters"
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    maxLength={72}
                    aria-invalid={Boolean(error)}
                  />
                  <button
                    type="button"
                    className="login-eye"
                    onClick={() => setVisible((prev) => !prev)}
                    aria-label={visible ? 'Hide password' : 'Show password'}
                  >
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </label>
            </>
          )}

          <button type="submit" className="btn btn-gold login-submit" disabled={busy}>
            {busy ? <LoaderCircle size={18} className="spin" /> : mode === 'owner' ? <KeyRound size={17} /> : <LockKeyhole size={17} />}
            {busy ? 'Opening the ledger…' : copy.submit}
            {!busy ? <ArrowRight size={17} /> : null}
          </button>

          {mode !== 'owner' ? (
            <p className="login-help">
              First trade is free. <strong>KES 50 a month</strong> keeps your storage after that. Pay by M-Pesa and the owner confirms it.
            </p>
          ) : null}

          <p className="login-help login-help-owner">
            {mode === 'owner' ? (
              <button type="button" className="text-link" onClick={() => switchMode('signin')}>
                ← Back to member sign in
              </button>
            ) : (
              <button type="button" className="text-link" onClick={() => switchMode('owner')}>
                Owner master sign in
              </button>
            )}
          </p>
        </form>
      </section>
    </div>
  );
}
