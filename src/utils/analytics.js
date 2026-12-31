import { addDaysISO, formatDate, isoDate, parseISO, todayISO } from './format.js';

export const PERIODS = [
  { value: 'all', label: 'All time' },
  { value: 'month', label: 'This month' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'year', label: 'This year' },
];

export function periodStart(period, now = new Date()) {
  const today = isoDate(now);
  if (period === 'month') return `${today.slice(0, 8)}01`;
  if (period === '30d') return addDaysISO(-29, now);
  if (period === '90d') return addDaysISO(-89, now);
  if (period === 'year') return `${today.slice(0, 4)}-01-01`;
  return null;
}

export function filterByPeriod(trades, period) {
  const start = periodStart(period);
  if (!start) return trades;
  return trades.filter((t) => t.date >= start);
}

export function sortByDateDesc(trades) {
  return [...trades].sort((a, b) => {
    const dateOrder = String(b.date).localeCompare(String(a.date));
    if (dateOrder !== 0) return dateOrder;
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
}

export function sortClosedAsc(trades) {
  return trades
    .filter((t) => t.status === 'closed')
    .sort((a, b) => {
      const dateOrder = String(a.date).localeCompare(String(b.date));
      if (dateOrder !== 0) return dateOrder;
      return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });
}

export function rOf(trade) {
  if (!trade || trade.pnl === null || trade.pnl === undefined) return null;
  if (!Number.isFinite(Number(trade.risk)) || Number(trade.risk) <= 0) return null;
  return Number(trade.pnl) / Number(trade.risk);
}

export function plannedRR(trade) {
  const entry = Number(trade?.entry);
  const stop = Number(trade?.stop);
  const target = Number(trade?.target);
  if (![entry, stop, target].every(Number.isFinite)) return null;
  const risk = Math.abs(entry - stop);
  const reward = Math.abs(target - entry);
  if (risk <= 0 || reward <= 0) return null;
  return reward / risk;
}

const sum = (list) => list.reduce((total, n) => total + (Number.isFinite(n) ? n : 0), 0);

function emptyStats() {
  return {
    count: 0,
    wins: 0,
    losses: 0,
    breakeven: 0,
    winRate: 0,
    grossProfit: 0,
    grossLoss: 0,
    profitFactor: 0,
    netPnl: 0,
    avgWin: 0,
    avgLoss: 0,
    payoff: 0,
    expectancy: 0,
    expectancyR: 0,
    totalR: 0,
    avgR: 0,
    maxDrawdown: 0,
    maxDrawdownPct: 0,
    bestTrade: null,
    worstTrade: null,
    longestWinStreak: 0,
    longestLossStreak: 0,
    currentStreak: { type: 'none', count: 0 },
    planCount: 0,
    offPlanCount: 0,
    planNet: 0,
    offPlanNet: 0,
    planAvg: 0,
    offPlanAvg: 0,
    disciplineRate: 0,
    roi: 0,
    finalEquity: 0,
  };
}

export function computeStats(trades, startingBalance = 0) {
  const closed = sortClosedAsc(trades);
  const stats = emptyStats();
  if (!closed.length) {
    stats.finalEquity = Number(startingBalance) || 0;
    return stats;
  }

  const base = Number(startingBalance) > 0 ? Number(startingBalance) : 0;
  let equity = base;
  let peak = base;
  let maxDrawdown = 0;
  let maxDrawdownPct = 0;

  let winRun = 0;
  let lossRun = 0;
  let longestWin = 0;
  let longestLoss = 0;
  let currentType = 'none';
  let currentCount = 0;

  const rs = [];
  for (const trade of closed) {
    const pnl = Number(trade.pnl) || 0;
    const r = rOf(trade) ?? 0;
    rs.push(r);
    stats.netPnl += pnl;
    equity += pnl;
    if (equity > peak) peak = equity;
    const drawdown = peak - equity;
    if (drawdown > maxDrawdown) maxDrawdown = drawdown;
    if (peak > 0) maxDrawdownPct = Math.max(maxDrawdownPct, drawdown / peak);

    if (pnl > 0) {
      stats.wins += 1;
      stats.grossProfit += pnl;
      winRun += 1;
      lossRun = 0;
      longestWin = Math.max(longestWin, winRun);
      currentType = 'win';
      currentCount = winRun;
      if (!stats.bestTrade || pnl > stats.bestTrade.pnl) stats.bestTrade = trade;
    } else if (pnl < 0) {
      stats.losses += 1;
      stats.grossLoss += Math.abs(pnl);
      lossRun += 1;
      winRun = 0;
      longestLoss = Math.max(longestLoss, lossRun);
      currentType = 'loss';
      currentCount = lossRun;
      if (!stats.worstTrade || pnl < stats.worstTrade.pnl) stats.worstTrade = trade;
    } else {
      stats.breakeven += 1;
      winRun = 0;
      lossRun = 0;
      currentType = 'none';
      currentCount = 0;
    }

    if (trade.followedPlan) {
      stats.planCount += 1;
      stats.planNet += pnl;
    } else {
      stats.offPlanCount += 1;
      stats.offPlanNet += pnl;
    }
  }

  stats.count = closed.length;
  stats.winRate = stats.wins / stats.count;
  stats.profitFactor = stats.grossLoss > 0 ? stats.grossProfit / stats.grossLoss : stats.grossProfit > 0 ? Infinity : 0;
  stats.avgWin = stats.wins ? stats.grossProfit / stats.wins : 0;
  stats.avgLoss = stats.losses ? stats.grossLoss / stats.losses : 0;
  stats.payoff = stats.avgLoss > 0 ? stats.avgWin / stats.avgLoss : stats.avgWin > 0 ? Infinity : 0;
  stats.expectancy = stats.netPnl / stats.count;
  stats.totalR = sum(rs);
  stats.avgR = stats.totalR / stats.count;
  stats.expectancyR = stats.avgR;
  stats.maxDrawdown = maxDrawdown;
  stats.maxDrawdownPct = maxDrawdownPct;
  stats.longestWinStreak = longestWin;
  stats.longestLossStreak = longestLoss;
  stats.currentStreak = { type: currentType, count: currentCount };
  stats.disciplineRate = stats.planCount / stats.count;
  stats.planAvg = stats.planCount ? stats.planNet / stats.planCount : 0;
  stats.offPlanAvg = stats.offPlanCount ? stats.offPlanNet / stats.offPlanCount : 0;
  stats.roi = base > 0 ? stats.netPnl / base : 0;
  stats.finalEquity = base + stats.netPnl;
  return stats;
}

export function buildEquitySeries(trades, startingBalance = 0) {
  const closed = sortClosedAsc(trades);
  const base = Number(startingBalance) || 0;
  let equity = base;
  let cumulativeR = 0;
  const points = [{ name: 'Start', fullDate: '', equity: base, r: 0, pnl: 0, pair: 'Opening balance', index: 0 }];
  closed.forEach((trade, index) => {
    const pnl = Number(trade.pnl) || 0;
    equity += pnl;
    cumulativeR += rOf(trade) ?? 0;
    points.push({
      name: formatDate(trade.date),
      fullDate: trade.date,
      equity,
      r: Number(cumulativeR.toFixed(2)),
      pnl,
      pair: trade.pair,
      index: index + 1,
    });
  });
  return points;
}

function summarize(key, list) {
  const wins = list.filter((t) => Number(t.pnl) > 0);
  const losses = list.filter((t) => Number(t.pnl) < 0);
  const grossProfit = sum(wins.map((t) => Number(t.pnl)));
  const grossLoss = Math.abs(sum(losses.map((t) => Number(t.pnl))));
  const netPnl = sum(list.map((t) => Number(t.pnl)));
  const totalR = sum(list.map((t) => rOf(t) ?? 0));
  return {
    key,
    trades: list,
    count: list.length,
    wins: wins.length,
    losses: losses.length,
    winRate: list.length ? wins.length / list.length : 0,
    grossProfit,
    grossLoss,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0,
    netPnl,
    totalR,
    avgR: list.length ? totalR / list.length : 0,
    avgPnl: list.length ? netPnl / list.length : 0,
  };
}

export function groupPerformance(closed, keyFn) {
  const map = new Map();
  for (const trade of closed) {
    const key = keyFn(trade);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(trade);
  }
  return Array.from(map.entries()).map(([key, list]) => summarize(key, list));
}

export function byPair(closed) {
  return groupPerformance(closed, (t) => t.pair).sort((a, b) => Math.abs(b.netPnl) - Math.abs(a.netPnl));
}

export function bySetup(closed) {
  return groupPerformance(closed, (t) => t.setup || 'Other').sort((a, b) => b.netPnl - a.netPnl);
}

export function bySession(closed) {
  const order = ['Asia', 'London', 'London/NY Overlap', 'New York', 'Sydney', 'Other'];
  return groupPerformance(closed, (t) => t.session || 'Other').sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function byWeekday(closed) {
  const groups = groupPerformance(closed, (t) => {
    const date = parseISO(t.date);
    if (!date) return 'Other';
    return WEEKDAYS[(date.getDay() + 6) % 7];
  });
  return groups.sort((a, b) => {
    const ai = WEEKDAYS.indexOf(a.key);
    const bi = WEEKDAYS.indexOf(b.key);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
}

export function byDirection(closed) {
  const long = summarize('Long', closed.filter((t) => t.direction === 'long'));
  const short = summarize('Short', closed.filter((t) => t.direction === 'short'));
  return { long, short };
}

export function byConfidence(closed) {
  const results = [];
  for (let level = 1; level <= 5; level += 1) {
    const list = closed.filter((t) => Number(t.confidence) === level);
    if (!list.length) continue;
    results.push({ ...summarize(String(level), list), level });
  }
  return results;
}

export function rDistribution(closed) {
  const bins = [
    { label: '< -1R', tone: 'loss', test: (r) => r < -1 },
    { label: '-1R to 0', tone: 'loss', test: (r) => r >= -1 && r < 0 },
    { label: '0 to 1R', tone: 'neutral', test: (r) => r >= 0 && r < 1 },
    { label: '1R to 2R', tone: 'win', test: (r) => r >= 1 && r < 2 },
    { label: '2R to 3R', tone: 'win', test: (r) => r >= 2 && r < 3 },
    { label: '3R+', tone: 'gold', test: (r) => r >= 3 },
  ];
  const rs = closed.map((t) => rOf(t)).filter((r) => r !== null);
  return bins.map((bin) => ({ label: bin.label, tone: bin.tone, count: rs.filter(bin.test).length }));
}

export function dailyBreakdown(closed) {
  const map = new Map();
  for (const trade of closed) {
    const entry = map.get(trade.date) || { pnl: 0, count: 0, wins: 0, losses: 0, r: 0 };
    const pnl = Number(trade.pnl) || 0;
    entry.pnl += pnl;
    entry.count += 1;
    if (pnl > 0) entry.wins += 1;
    if (pnl < 0) entry.losses += 1;
    entry.r += rOf(trade) ?? 0;
    map.set(trade.date, entry);
  }
  return map;
}

export function computeInsights(trades) {
  const closed = sortClosedAsc(trades);
  const stats = computeStats(closed, 0);
  const setups = bySetup(closed).filter((g) => g.count >= 2);
  const pairs = byPair(closed).filter((g) => g.count >= 2);
  const sessions = bySession(closed).filter((g) => g.count >= 2);
  const weekdays = byWeekday(closed);

  const bestSetup = [...setups].sort((a, b) => b.netPnl - a.netPnl)[0] || null;
  const worstSetup = [...setups].sort((a, b) => a.netPnl - b.netPnl)[0] || null;
  const bestPair = [...pairs].sort((a, b) => b.netPnl - a.netPnl)[0] || null;
  const bestSession = [...sessions].sort((a, b) => b.netPnl - a.netPnl)[0] || null;
  const bestWeekday = [...weekdays].sort((a, b) => b.netPnl - a.netPnl)[0] || null;

  return {
    stats,
    bestSetup,
    worstSetup,
    bestPair,
    bestSession,
    bestWeekday,
    plan: { count: stats.planCount, net: stats.planNet, avg: stats.planAvg },
    offPlan: { count: stats.offPlanCount, net: stats.offPlanNet, avg: stats.offPlanAvg },
  };
}

export function monthMatrix(year, month) {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < offset; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ day, iso: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}` });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function isThisMonth(iso, now = new Date()) {
  return typeof iso === 'string' && iso.slice(0, 7) === todayISO().slice(0, 7);
}
