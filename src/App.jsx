import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api, ApiError } from './api.js';
import { BottomNav, Sidebar, Topbar } from './components/Chrome.jsx';
import { PlanBanner, Toast } from './components/Common.jsx';
import LoginScreen from './components/LoginScreen.jsx';
import Paywall from './components/Paywall.jsx';
import TradeDetail from './components/TradeDetail.jsx';
import TradeForm from './components/TradeForm.jsx';
import { BrandMark } from './components/Brand.jsx';
import { NAV_ITEMS } from './data/constants.js';
import Overview from './pages/Overview.jsx';
import Journal from './pages/Journal.jsx';
import Edge from './pages/Edge.jsx';
import RiskDesk from './pages/RiskDesk.jsx';
import Members from './pages/Members.jsx';

const PAGE_IDS = NAV_ITEMS.map((item) => item.id);
const FALLBACK_SETTINGS = { startingBalance: 10000, currency: 'USD', maxRiskPct: 1.5 };

function pageFromHash() {
  const value = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  return PAGE_IDS.includes(value) ? value : 'overview';
}

function BootScreen({ label = 'Opening the ledger…' }) {
  return (
    <div className="boot-screen">
      <div className="boot-inner">
        <span className="boot-mark"><BrandMark size={70} /></span>
        <span className="boot-brand">ST. DERRICK&apos;S FX</span>
        <span className="boot-label">{label}</span>
        <span className="boot-line" aria-hidden="true" />
      </div>
    </div>
  );
}

function BootError({ message, onRetry }) {
  return (
    <div className="boot-screen">
      <div className="boot-error">
        <span className="boot-mark"><BrandMark size={64} /></span>
        <span className="eyebrow">The ledger is out of reach</span>
        <h1>We could not open your journal.</h1>
        <p>{message}</p>
        <button type="button" className="btn btn-gold" onClick={onRetry}>
          <RefreshCw size={16} />
          Try again
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const [auth, setAuth] = useState('checking');
  const [bootError, setBootError] = useState('');
  const [session, setSession] = useState(null);
  const [trades, setTrades] = useState([]);
  const [settings, setSettings] = useState(FALLBACK_SETTINGS);
  const [page, setPage] = useState(() => pageFromHash());
  const [period, setPeriod] = useState('all');
  const [form, setForm] = useState({ open: false, trade: null });
  const [detailTrade, setDetailTrade] = useState(null);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [demoBusy, setDemoBusy] = useState(false);
  const [clearBusy, setClearBusy] = useState(false);

  const isOwner = session?.role === 'owner';
  const visibleNav = useMemo(() => NAV_ITEMS.filter((item) => !item.ownerOnly || isOwner), [isOwner]);

  const dismissToast = useCallback(() => setToast(null), []);
  const notify = useCallback((kind, message) => {
    setToast({ id: Date.now(), kind, message });
  }, []);

  const applyState = useCallback((data) => {
    setTrades(Array.isArray(data.trades) ? data.trades : []);
    setSettings({ ...FALLBACK_SETTINGS, ...(data.settings || {}) });
    if (data.role) setSession({ role: data.role, user: data.user || null });
  }, []);

  const refreshState = useCallback(async () => {
    const data = await api.getState();
    applyState(data);
    return data;
  }, [applyState]);

  const bootstrap = useCallback(async () => {
    setAuth('checking');
    setBootError('');
    try {
      const status = await api.authStatus();
      if (!status.authenticated) {
        setSession(null);
        setAuth('login');
        return;
      }
      const data = await api.getState();
      applyState(data);
      setAuth('ready');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setSession(null);
        setAuth('login');
        return;
      }
      setBootError(err.message || 'The journal server is not answering.');
      setAuth('error');
    }
  }, [applyState]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const onHashChange = () => setPage(pageFromHash());
    window.addEventListener('hashchange', onHashChange);
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#/overview');
    }
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (auth === 'ready' && page === 'members' && !isOwner) navigate('overview');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth, page, isOwner]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [page]);

  useEffect(() => {
    const current = NAV_ITEMS.find((item) => item.id === page);
    document.title = auth === 'login' ? "Private access — ST. DERRICK'S FX" : `${current ? current.label : 'Overview'} — ST. DERRICK'S FX`;
  }, [page, auth]);

  function navigate(next) {
    if (!PAGE_IDS.includes(next)) return;
    if (next === pageFromHash()) {
      setPage(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.location.hash = `#/${next}`;
  }

  const finishLogin = useCallback(async () => {
    const data = await api.getState();
    applyState(data);
    setPage(pageFromHash());
    setAuth('ready');
  }, [applyState]);

  const handleOwnerLogin = useCallback(
    async (code) => {
      await api.ownerLogin(code);
      await finishLogin();
    },
    [finishLogin],
  );

  const handleMemberLogin = useCallback(
    async (username, password) => {
      await api.loginMember(username, password);
      await finishLogin();
    },
    [finishLogin],
  );

  const handleRegister = useCallback(
    async (username, password) => {
      await api.register(username, password);
      await finishLogin();
    },
    [finishLogin],
  );

  const handleLock = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Lock the screen locally even if the server is briefly unreachable.
    }
    setForm({ open: false, trade: null });
    setDetailTrade(null);
    setPaywallOpen(false);
    setTrades([]);
    setSession(null);
    setToast(null);
    setAuth('login');
  }, []);

  const openAdd = useCallback(() => {
    if (session?.role === 'member' && session.user && !session.user.canAddTrade) {
      setDetailTrade(null);
      setPaywallOpen(true);
      return;
    }
    setDetailTrade(null);
    setForm({ open: true, trade: null });
  }, [session]);

  const openTrade = useCallback((trade) => {
    setDetailTrade(trade);
  }, []);

  const openEdit = useCallback((trade) => {
    setDetailTrade(null);
    setForm({ open: true, trade });
  }, []);

  const closeForm = useCallback(() => {
    setForm({ open: false, trade: null });
  }, []);

  const handleSaveTrade = useCallback(
    async (payload) => {
      const editing = Boolean(form.trade?.id);
      if (editing) {
        const { trade } = await api.updateTrade(form.trade.id, payload);
        setTrades((prev) => prev.map((item) => (item.id === trade.id ? trade : item)));
        notify('success', 'Trade updated. The numbers and notes are saved.');
      } else {
        const { trade } = await api.createTrade(payload);
        setTrades((prev) => [trade, ...prev]);
        notify('success', 'Trade added to the ledger.');
      }
      setForm({ open: false, trade: null });
      if (session?.role === 'member') {
        try {
          await refreshState();
        } catch {
          // The new trade is already in the list; the plan status will refresh on the next load.
        }
      }
    },
    [form.trade, notify, refreshState, session],
  );

  const handleDeleteTrade = useCallback(
    async (id) => {
      await api.deleteTrade(id);
      setTrades((prev) => prev.filter((item) => item.id !== id));
      setDetailTrade(null);
      notify('success', 'Trade deleted. The ledger has been updated.');
    },
    [notify],
  );

  const handleSaveSettings = useCallback(
    async (next) => {
      const { settings: saved } = await api.saveSettings(next);
      setSettings((prev) => ({ ...prev, ...saved }));
      notify('success', 'Journal settings saved.');
      return saved;
    },
    [notify],
  );

  const handleChangeCode = useCallback(
    async (code) => {
      await api.changeCode(code);
      notify('success', 'Access code updated. Use the new code to sign in as owner.');
    },
    [notify],
  );

  const handleSubmitPayment = useCallback(
    async (payload) => {
      await api.submitPayment(payload);
      await refreshState();
      notify('success', 'Payment sent. The owner will confirm it.');
    },
    [notify, refreshState],
  );

  const handleOpenPaywall = useCallback(() => {
    setPaywallOpen(true);
  }, []);

  const handleLoadDemo = useCallback(async () => {
    if (demoBusy) return;
    setDemoBusy(true);
    try {
      const data = await api.loadDemo();
      applyState(data);
      notify('success', 'Sample tape loaded. Explore every page, then clear it when you are ready.');
    } catch (err) {
      notify('error', err.message || 'Could not load the sample tape.');
    } finally {
      setDemoBusy(false);
    }
  }, [applyState, demoBusy, notify]);

  const handleClearDemo = useCallback(async () => {
    if (clearBusy) return;
    setClearBusy(true);
    try {
      await api.clearDemo();
      const data = await api.getState();
      applyState(data);
      setDetailTrade((current) => (current?.sample ? null : current));
      notify('success', 'Sample trades removed. Your ledger is yours again.');
    } catch (err) {
      notify('error', err.message || 'Could not clear the sample trades.');
    } finally {
      setClearBusy(false);
    }
  }, [applyState, clearBusy, notify]);

  if (auth === 'checking') return <BootScreen />;
  if (auth === 'error') return <BootError message={bootError} onRetry={bootstrap} />;
  if (auth === 'login') {
    return <LoginScreen onOwnerLogin={handleOwnerLogin} onMemberLogin={handleMemberLogin} onRegister={handleRegister} />;
  }

  const demoProps = isOwner
    ? { onLoadDemo: handleLoadDemo, onClearDemo: handleClearDemo, demoBusy, clearBusy }
    : {};
  const shared = { trades, settings, onAdd: openAdd };

  return (
    <div className="app-shell">
      <Sidebar active={page} onNavigate={navigate} onAdd={openAdd} onLock={handleLock} items={visibleNav} session={session} />
      <div className="app-main">
        <Topbar active={page} onAdd={openAdd} items={visibleNav} />
        <main className="content">
          {session?.role === 'member' ? <PlanBanner user={session.user} onPay={handleOpenPaywall} /> : null}
          {page === 'overview' ? (
            <Overview
              {...shared}
              {...demoProps}
              greetingName={isOwner ? 'Derrick' : session?.user?.username}
              period={period}
              setPeriod={setPeriod}
              onOpenTrade={openTrade}
              onNavigate={navigate}
              onOpenPaywall={handleOpenPaywall}
            />
          ) : null}
          {page === 'journal' ? (
            <Journal
              {...shared}
              {...demoProps}
              onOpenTrade={openTrade}
            />
          ) : null}
          {page === 'edge' ? (
            <Edge
              {...shared}
              {...demoProps}
              period={period}
              setPeriod={setPeriod}
            />
          ) : null}
          {page === 'risk' ? (
            <RiskDesk
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onChangeCode={handleChangeCode}
              onLock={handleLock}
              isOwner={isOwner}
            />
          ) : null}
          {page === 'members' && isOwner ? (
            <Members onChanged={refreshState} notify={notify} />
          ) : null}
        </main>
      </div>

      <BottomNav active={page} onNavigate={navigate} onAdd={openAdd} items={visibleNav} />

      {form.open ? (
        <TradeForm
          key={form.trade?.id || 'new-trade'}
          trade={form.trade}
          settings={settings}
          onSubmit={handleSaveTrade}
          onClose={closeForm}
        />
      ) : null}

      {detailTrade ? (
        <TradeDetail
          key={detailTrade.id}
          trade={detailTrade}
          currency={settings.currency}
          onClose={() => setDetailTrade(null)}
          onEdit={() => openEdit(detailTrade)}
          onDelete={handleDeleteTrade}
        />
      ) : null}

      {paywallOpen && session?.role === 'member' ? (
        <Paywall user={session.user} onSubmit={handleSubmitPayment} onClose={() => setPaywallOpen(false)} />
      ) : null}

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
