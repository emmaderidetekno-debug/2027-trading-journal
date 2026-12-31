import { BookOpen, LayoutDashboard, LockKeyhole, Plus, Radar, ShieldCheck, Users } from 'lucide-react';
import { NAV_ITEMS, QUOTES } from '../data/constants.js';
import { BrandLockup } from './Brand.jsx';

const ICONS = {
  overview: LayoutDashboard,
  journal: BookOpen,
  edge: Radar,
  risk: ShieldCheck,
  members: Users,
};

function shortDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function StatusCopy({ session }) {
  if (session?.role === 'owner') {
    return (
      <div>
        <strong>Owner · master login</strong>
        <span>Full access · no fee</span>
      </div>
    );
  }
  const user = session?.user;
  let label = 'Member';
  if (user) {
    if (user.active) label = `Paid until ${shortDate(user.paidUntil)}`;
    else if (user.pendingPayment) label = 'Payment pending confirmation';
    else if (user.freeTradeUsed) label = 'Free trade used · KES to continue';
    else label = 'Free trial · 1 trade free';
  }
  return (
    <div>
      <strong>@{user?.username || 'member'}</strong>
      <span>{label}</span>
    </div>
  );
}

export function Sidebar({ active, onNavigate, onAdd, onLock, items = NAV_ITEMS, session }) {
  const quote = QUOTES[new Date().getDate() % QUOTES.length];
  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <BrandLockup onClick={() => onNavigate('overview')} />
      </div>

      <button type="button" className="btn btn-gold sidebar-add" onClick={onAdd}>
        <Plus size={17} strokeWidth={2.4} />
        Record a trade
      </button>

      <nav className="sidebar-nav" aria-label="Main navigation">
        <span className="nav-kicker">Workspace</span>
        {items.map((item) => {
          const Icon = ICONS[item.id] || LayoutDashboard;
          return (
            <button
              type="button"
              key={item.id}
              className={`nav-item ${active === item.id ? 'active' : ''}`}
              onClick={() => onNavigate(item.id)}
              aria-current={active === item.id ? 'page' : undefined}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span className="nav-item-copy">
                <span>{item.label}</span>
                <small>{item.caption}</small>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-bottom">
        <div className="margin-note">
          <span className="margin-note-mark">“</span>
          <p>{quote}</p>
          <span className="margin-note-label">Margin note</span>
        </div>
        <div className="ledger-status">
          <span className="status-dot" />
          <StatusCopy session={session} />
        </div>
        <button type="button" className="lock-button" onClick={onLock}>
          <LockKeyhole size={14} />
          Lock journal
        </button>
      </div>
    </aside>
  );
}

export function Topbar({ active, onAdd, items = NAV_ITEMS }) {
  const current = items.find((item) => item.id === active) || items[0] || NAV_ITEMS[0];
  const dateText = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  return (
    <header className="topbar">
      <div className="topbar-mobile-brand">
        <BrandLockup compact />
      </div>
      <div className="topbar-crumb">
        <span className="crumb-root">Ledger</span>
        <span className="crumb-slash">/</span>
        <span className="crumb-current">{current.label}</span>
      </div>
      <div className="topbar-actions">
        <span className="today-chip">{dateText}</span>
        <button type="button" className="btn btn-gold btn-sm topbar-add" onClick={onAdd}>
          <Plus size={16} strokeWidth={2.4} />
          Record trade
        </button>
      </div>
    </header>
  );
}

export function BottomNav({ active, onNavigate, onAdd, items = NAV_ITEMS }) {
  const left = items.slice(0, 2);
  const right = items.slice(2);
  const renderItem = (item) => {
    const Icon = ICONS[item.id] || LayoutDashboard;
    return (
      <button
        type="button"
        key={item.id}
        className={`bottom-nav-item ${active === item.id ? 'active' : ''}`}
        onClick={() => onNavigate(item.id)}
        aria-current={active === item.id ? 'page' : undefined}
      >
        <Icon size={20} strokeWidth={1.8} />
        <span>{item.shortLabel}</span>
      </button>
    );
  };
  return (
    <nav className="bottom-nav" aria-label="Mobile navigation">
      {left.map(renderItem)}
      <div className="bottom-nav-fab-wrap">
        <button type="button" className="bottom-nav-fab" onClick={onAdd} aria-label="Record a trade">
          <Plus size={25} strokeWidth={2.4} />
        </button>
      </div>
      {right.map(renderItem)}
    </nav>
  );
}
