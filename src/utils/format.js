import { PAIR_MAP } from '../data/constants.js';

const pad = (n) => String(n).padStart(2, '0');
const moneyCache = new Map();

function moneyFormat(currency, compact) {
  const key = `${currency}-${compact ? 'compact' : 'full'}`;
  if (!moneyCache.has(key)) {
    moneyCache.set(
      key,
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
        currencyDisplay: 'narrowSymbol',
        notation: compact ? 'compact' : 'standard',
        minimumFractionDigits: compact ? 0 : 2,
        maximumFractionDigits: compact ? 1 : 2,
      }),
    );
  }
  return moneyCache.get(key);
}

export function formatMoney(value, currency = 'USD', { sign = false, compact = false } = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  const clean = Math.abs(n) < 0.005 ? 0 : n;
  let text = moneyFormat(currency, compact).format(Math.abs(clean));
  if (clean < 0) return `-${text}`;
  if (sign && clean > 0) return `+${text}`;
  return text;
}

export function formatPct(value, { sign = false, decimals = 1 } = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  const clean = Math.abs(n) < 0.00005 ? 0 : n;
  const text = `${(Math.abs(clean) * 100).toFixed(decimals)}%`;
  if (clean < 0) return `-${text}`;
  if (sign && clean > 0) return `+${text}`;
  return text;
}

export function formatR(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  const clean = Math.abs(n) < 0.005 ? 0 : n;
  const text = `${Math.abs(clean).toFixed(2)}R`;
  if (clean < 0) return `-${text}`;
  if (clean > 0) return `+${text}`;
  return text;
}

export function formatNumber(value, decimals = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

export function pairDecimals(pair) {
  if (PAIR_MAP[pair]) return PAIR_MAP[pair].decimals;
  const n = 1;
  if (/JPY$/.test(pair || '')) return 3;
  if (/^(BTC|ETH|SOL|XAU|XAG|NAS|US30|SPX|USOIL)/.test(pair || '')) return 2;
  return 5;
}

export function formatPrice(value, pair) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return formatNumber(n, pairDecimals(pair));
}

export function isoDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayISO() {
  return isoDate(new Date());
}

export function addDaysISO(offset, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  d.setDate(d.getDate() + offset);
  return isoDate(d);
}

export function parseISO(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value, { year = false, weekday = false } = {}) {
  const date = parseISO(value);
  if (!date) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(year ? { year: 'numeric' } : {}),
    ...(weekday ? { weekday: 'short' } : {}),
  });
}

export function niceDate(value) {
  if (value === todayISO()) return 'Today';
  if (value === addDaysISO(-1)) return 'Yesterday';
  return formatDate(value);
}

export function toneClass(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || Math.abs(n) < 0.005) return 'flat';
  return n > 0 ? 'pos' : 'neg';
}

export function relativeDuration(iso) {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const minutes = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

export function compactNumber(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}
