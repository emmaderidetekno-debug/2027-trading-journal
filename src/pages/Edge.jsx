import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Clock3, Plus, Sparkles, TrendingDown, TrendingUp, Trophy } from 'lucide-react';
import { DemoBanner, EmptyState, PageIntro, PeriodFilter } from '../components/Common.jsx';
import {
  byConfidence,
  byDirection,
  bySession,
  bySetup,
  byWeekday,
  computeInsights,
  computeStats,
  filterByPeriod,
  rDistribution,
} from '../utils/analytics.js';
import { formatMoney, formatPct, formatR, toneClass } from '../utils/format.js';

const shortSetup = (name) =>
  ({ 'Supply & Demand': 'S&D', 'Trend Continuation': 'Trend', 'Liquidity Sweep': 'Sweep', 'News Play': 'News' })[name] || name;

function SetupTooltip({ active, payload, currency }) {
  if (!active || !payload?.length) return null;
  const g = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <span>{g.key}</span>
      <strong className={toneClass(g.netPnl)}>{formatMoney(g.netPnl, currency, { sign: true })}</strong>
      <small>{g.count} trades · {formatPct(g.winRate, { decimals: 0 })} win · {formatR(g.totalR)}</small>
    </div>
  );
}

function WeekdayTooltip({ active, payload, currency }) {
  if (!active || !payload?.length) return null;
  const g = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <span>{g.key}</span>
      <strong className={toneClass(g.netPnl)}>{formatMoney(g.netPnl, currency, { sign: true })}</strong>
      <small>{g.count} trades · {formatPct(g.winRate, { decimals: 0 })} win · {formatMoney(g.avgPnl, currency, { sign: true })} avg</small>
    </div>
  );
}

function CountTooltip({ active, payload, suffix = 'trades' }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <span>{p.name || p.label}</span>
      <strong>{p.count} {Number(p.count) === 1 ? suffix.replace(/s$/, '') : suffix}</strong>
    </div>
  );
}

function ConfidenceTooltip({ active, payload, currency }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <span>Conviction {p.level} of 5</span>
      <strong className={toneClass(p.avgR)}>{formatR(p.avgR)} average</strong>
      <small>{p.count} trades · {formatPct(p.winRate, { decimals: 0 })} win · {formatMoney(p.netPnl, currency, { sign: true })} total</small>
    </div>
  );
}

const AXIS_TICK = { fill: '#7f8d86', fontSize: 11 };

export default function Edge({
  trades,
  settings,
  period,
  setPeriod,
  onAdd,
  onLoadDemo,
  onClearDemo,
  demoBusy,
  clearBusy,
}) {
  const currency = settings.currency;
  const money = (value, options = {}) => formatMoney(value, currency, options);

  const scoped = useMemo(() => filterByPeriod(trades, period), [trades, period]);
  const closed = useMemo(() => scoped.filter((t) => t.status === 'closed'), [scoped]);
  const stats = useMemo(() => computeStats(scoped, settings.startingBalance), [scoped, settings.startingBalance]);
  const insights = useMemo(() => computeInsights(scoped), [scoped]);
  const setupGroups = useMemo(() => bySetup(closed).filter((g) => g.netPnl !== 0 || g.count > 0), [closed]);
  const weekdayGroups = useMemo(() => byWeekday(closed), [closed]);
  const sessionGroups = useMemo(() => bySession(closed), [closed]);
  const direction = useMemo(() => byDirection(closed), [closed]);
  const rBins = useMemo(() => rDistribution(closed), [closed]);
  const confidenceGroups = useMemo(() => byConfidence(closed), [closed]);
  const demoCount = useMemo(() => trades.filter((t) => t.sample).length, [trades]);

  const header = (
    <PageIntro
      eyebrow="Edge analytics"
      title="Patterns, not predictions."
      subtitle="The journal groups your trades so you can see what pays, what leaks, and when you are at your best."
    >
      <PeriodFilter value={period} onChange={setPeriod} />
    </PageIntro>
  );

  if (!trades.length) {
    return (
      <div className="page page-enter">
        {header}
        <EmptyState
          title="Insight needs a little evidence."
          text="Log a few closed trades and this page will show which setups, sessions and habits are actually paying you."
          onAdd={onAdd}
          onLoadDemo={onLoadDemo}
          demoBusy={demoBusy}
        />
      </div>
    );
  }

  if (!closed.length) {
    return (
      <div className="page page-enter">
        {header}
        <DemoBanner count={demoCount} onClear={onClearDemo} busy={clearBusy} />
        <div className="card edge-empty">
          <span className="edge-empty-icon"><Sparkles size={24} /></span>
          <h3>No closed trades in this window.</h3>
          <p>Open positions are not scored until they close. Widen the period, or record a closed trade to start the analysis.</p>
          <div className="empty-actions">
            <button type="button" className="btn btn-gold" onClick={onAdd}><Plus size={16} /> Record a trade</button>
            {period !== 'all' ? <button type="button" className="btn btn-ghost" onClick={() => setPeriod('all')}>Show all time</button> : null}
          </div>
        </div>
      </div>
    );
  }

  const { bestSetup, worstSetup, bestSession, bestWeekday, plan, offPlan } = insights;

  const cardOne = bestSetup
    ? {
        tone: 'pays',
        icon: <Trophy size={18} />,
        kicker: 'What pays',
        headline: `${bestSetup.key} leads the playbook.`,
        text: `${money(bestSetup.netPnl, { sign: true })} across ${bestSetup.count} trades, with a ${formatPct(bestSetup.winRate, { decimals: 0 })} win rate and ${formatR(bestSetup.totalR)} total.`,
      }
    : {
        tone: 'pays',
        icon: <Trophy size={18} />,
        kicker: 'What pays',
        headline: 'Not enough repeats yet.',
        text: 'Log at least two closed trades per setup and the journal will crown the one that pays you most.',
      };

  const cardTwo = bestSession
    ? {
        tone: 'pocket',
        icon: <Clock3 size={18} />,
        kicker: 'Your sweet spot',
        headline: `${bestSession.key} is your strongest session.`,
        text: `${money(bestSession.netPnl, { sign: true })} from ${bestSession.count} trades.${bestWeekday ? ` ${bestWeekday.key} is your best weekday at ${money(bestWeekday.netPnl, { sign: true })}.` : ''}`,
      }
    : {
        tone: 'pocket',
        icon: <Clock3 size={18} />,
        kicker: 'Your sweet spot',
        headline: 'Your best hours are still forming.',
        text: 'Keep tagging the session and weekday on every trade. Two or more repeats reveal where you trade with an edge.',
      };

  let cardThree;
  if (offPlan.count > 0 && offPlan.net < 0) {
    cardThree = {
      tone: 'leak',
      icon: <AlertTriangle size={18} />,
      kicker: 'The leak',
      headline: `Off-plan trades cost you ${money(Math.abs(offPlan.net))}.`,
      text: `${offPlan.count} ${offPlan.count === 1 ? 'trade broke' : 'trades broke'} your rules and averaged ${money(offPlan.avg, { sign: true })} each. By-the-book trades average ${money(plan.avg, { sign: true })}.`,
    };
  } else if (worstSetup && worstSetup.netPnl < 0) {
    cardThree = {
      tone: 'leak',
      icon: <AlertTriangle size={18} />,
      kicker: 'The leak',
      headline: `${worstSetup.key} is your weakest setup.`,
      text: `${money(worstSetup.netPnl, { sign: true })} across ${worstSetup.count} trades at a ${formatPct(worstSetup.winRate, { decimals: 0 })} win rate. Tighten the entry or retire it.`,
    };
  } else if (offPlan.count > 0) {
    cardThree = {
      tone: 'leak',
      icon: <AlertTriangle size={18} />,
      kicker: 'The leak',
      headline: 'The rules are holding.',
      text: `Off-plan trades made ${money(offPlan.net, { sign: true })} across ${offPlan.count}, but one green outlier is not an edge. By-the-book trades average ${money(plan.avg, { sign: true })}.`,
    };
  } else {
    cardThree = {
      tone: 'leak',
      icon: <AlertTriangle size={18} />,
      kicker: 'The leak',
      headline: 'No rule breaks logged.',
      text: `Every closed trade followed the plan and averaged ${money(plan.avg, { sign: true })}. That is the habit that compounds.`,
    };
  }

  const streakText =
    stats.currentStreak.type === 'none'
      ? 'Flat'
      : `${stats.currentStreak.count} ${stats.currentStreak.type === 'win' ? (stats.currentStreak.count === 1 ? 'win' : 'wins') : stats.currentStreak.count === 1 ? 'loss' : 'losses'}`;
  const streakTone = stats.currentStreak.type === 'win' ? 'pos' : stats.currentStreak.type === 'loss' ? 'neg' : '';

  const setupData = setupGroups.map((g) => ({ ...g, name: shortSetup(g.key), pnl: Number(Number(g.netPnl).toFixed(2)) }));
  const weekdayData = weekdayGroups.map((g) => ({ ...g, name: g.key, pnl: Number(Number(g.netPnl).toFixed(2)) }));
  const rData = rBins.map((bin) => ({ ...bin, name: bin.label, count: bin.count }));
  const confidenceData = confidenceGroups.map((g) => ({ ...g, name: `${g.level} / 5`, avgRValue: Number(Number(g.avgR).toFixed(2)) }));

  const totalDirection = direction.long.count + direction.short.count;
  const longShare = totalDirection ? (direction.long.count / totalDirection) * 100 : 50;
  const directionStory =
    direction.long.netPnl > 0 && direction.long.netPnl >= direction.short.netPnl
      ? 'Longs are carrying the book. Check whether shorts deserve a smaller size or a tighter filter.'
      : direction.short.netPnl > direction.long.netPnl
        ? 'Shorts are doing the heavy lifting. Make sure your long entries are not giving it back.'
        : 'Both sides are close. The next twenty trades will tell which one deserves more size.';

  return (
    <div className="page page-enter">
      {header}
      <DemoBanner count={demoCount} onClear={onClearDemo} busy={clearBusy} />

      <div className="insight-grid">
        {[cardOne, cardTwo, cardThree].map((card) => (
          <article className={`insight-card ${card.tone}`} key={card.kicker}>
            <div className="insight-top">
              <span className="insight-icon">{card.icon}</span>
              <span className="micro-label">{card.kicker}</span>
            </div>
            <h3>{card.headline}</h3>
            <p>{card.text}</p>
          </article>
        ))}
      </div>

      <section className="card metric-strip" aria-label="Key performance numbers">
        <div className="metric">
          <span>Expectancy / trade</span>
          <strong className={toneClass(stats.expectancy)}>{money(stats.expectancy, { sign: true })}</strong>
          <small>{formatR(stats.avgR)} average R</small>
        </div>
        <div className="metric">
          <span>Payoff ratio</span>
          <strong>{Number.isFinite(stats.payoff) ? stats.payoff.toFixed(2) : '∞'}</strong>
          <small>{money(stats.avgWin, { compact: true })} win / {money(stats.avgLoss, { compact: true })} loss</small>
        </div>
        <div className="metric">
          <span>Average win</span>
          <strong className="pos">{money(stats.avgWin)}</strong>
          <small>{stats.wins} winning trades</small>
        </div>
        <div className="metric">
          <span>Average loss</span>
          <strong className="neg">{money(stats.avgLoss)}</strong>
          <small>{stats.losses} losing trades</small>
        </div>
        <div className="metric">
          <span>Total R</span>
          <strong className={toneClass(stats.totalR)}>{formatR(stats.totalR)}</strong>
          <small>Across {stats.count} closed trades</small>
        </div>
        <div className="metric">
          <span>Current streak</span>
          <strong className={streakTone}>{streakText}</strong>
          <small>Best runs: {stats.longestWinStreak}W · {stats.longestLossStreak}L</small>
        </div>
      </section>

      <div className="dash-grid">
        <section className="card span-xl-7 chart-card">
          <div className="card-head">
            <div>
              <span className="eyebrow">Playbook scoreboard</span>
              <h3>Net P&amp;L by setup</h3>
            </div>
            <span className="soft-badge">{setupGroups.length} {setupGroups.length === 1 ? 'setup' : 'setups'}</span>
          </div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={setupData} margin={{ top: 12, right: 8, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="rgba(242,234,219,0.08)" />
                <XAxis dataKey="name" tick={{ ...AXIS_TICK, fontSize: 11 }} tickLine={false} axisLine={false} interval={0} dy={8} />
                <YAxis tickFormatter={(v) => money(v, { compact: true })} tick={{ ...AXIS_TICK, fontFamily: "'IBM Plex Mono', monospace" }} tickLine={false} axisLine={false} width={54} />
                <Tooltip content={<SetupTooltip currency={currency} />} cursor={{ fill: 'rgba(242,234,219,0.04)' }} />
                <ReferenceLine y={0} stroke="rgba(242,234,219,0.22)" />
                <Bar dataKey="pnl" radius={[5, 5, 0, 0]} maxBarSize={48} animationDuration={650}>
                  {setupData.map((entry) => (
                    <Cell key={entry.key} fill={entry.pnl >= 0 ? '#49c690' : '#e06b5c'} fillOpacity={0.86} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="chart-note">Bars show total closed P&amp;L for each playbook setup. Hover or tap a bar for win rate and R.</p>
        </section>

        <section className="card span-xl-5 direction-card">
          <div className="card-head">
            <div>
              <span className="eyebrow">Long or short?</span>
              <h3>Which side pays</h3>
            </div>
          </div>
          <div className="direction-split">
            <div className="direction-col long">
              <span className="direction-label"><TrendingUp size={15} /> Long</span>
              <strong className={toneClass(direction.long.netPnl)}>{money(direction.long.netPnl, { sign: true })}</strong>
              <span>{direction.long.count} {direction.long.count === 1 ? 'trade' : 'trades'} · {formatPct(direction.long.winRate, { decimals: 0 })} win</span>
              <small>{formatR(direction.long.totalR)} total R</small>
            </div>
            <span className="direction-vs">vs</span>
            <div className="direction-col short">
              <span className="direction-label"><TrendingDown size={15} /> Short</span>
              <strong className={toneClass(direction.short.netPnl)}>{money(direction.short.netPnl, { sign: true })}</strong>
              <span>{direction.short.count} {direction.short.count === 1 ? 'trade' : 'trades'} · {formatPct(direction.short.winRate, { decimals: 0 })} win</span>
              <small>{formatR(direction.short.totalR)} total R</small>
            </div>
          </div>
          <div className="direction-bar" aria-hidden="true">
            <span className="long" style={{ width: `${longShare}%` }} />
            <span className="short" style={{ width: `${100 - longShare}%` }} />
          </div>
          <div className="direction-key">
            <span><i className="dot long" /> {Math.round(longShare)}% of trades</span>
            <span><i className="dot short" /> {Math.round(100 - longShare)}% of trades</span>
          </div>
          <p className="chart-note direction-story">{directionStory}</p>
        </section>

        <section className="card span-xl-7 chart-card">
          <div className="card-head">
            <div>
              <span className="eyebrow">The weekly rhythm</span>
              <h3>Net P&amp;L by weekday</h3>
            </div>
            <span className="soft-badge">Close date</span>
          </div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={weekdayData} margin={{ top: 12, right: 8, left: -10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="rgba(242,234,219,0.08)" />
                <XAxis dataKey="name" tick={{ ...AXIS_TICK, fontFamily: "'IBM Plex Mono', monospace" }} tickLine={false} axisLine={false} dy={8} />
                <YAxis tickFormatter={(v) => money(v, { compact: true })} tick={{ ...AXIS_TICK, fontFamily: "'IBM Plex Mono', monospace" }} tickLine={false} axisLine={false} width={54} />
                <Tooltip content={<WeekdayTooltip currency={currency} />} cursor={{ fill: 'rgba(242,234,219,0.04)' }} />
                <ReferenceLine y={0} stroke="rgba(242,234,219,0.22)" />
                <Bar dataKey="pnl" radius={[5, 5, 0, 0]} maxBarSize={52} animationDuration={650}>
                  {weekdayData.map((entry) => (
                    <Cell key={entry.key} fill={entry.pnl >= 0 ? '#d6ad63' : '#e06b5c'} fillOpacity={0.86} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="chart-note">Gold bars are green weekdays. Red bars are red weekdays. The count is on hover.</p>
        </section>

        <section className="card span-xl-5 session-card">
          <div className="card-head">
            <div>
              <span className="eyebrow">The clock is an edge</span>
              <h3>Session performance</h3>
            </div>
          </div>
          <div className="session-bars edge-sessions">
            {sessionGroups.map((group) => {
              const positive = group.netPnl >= 0;
              const maxAbs = Math.max(1, ...sessionGroups.map((g) => Math.abs(g.netPnl)));
              return (
                <div className="session-bar-row" key={group.key}>
                  <div className="session-bar-head">
                    <strong>{group.key}</strong>
                    <span>{group.count} {group.count === 1 ? 'trade' : 'trades'} · {formatPct(group.winRate, { decimals: 0 })} win</span>
                    <em className={toneClass(group.netPnl)}>{money(group.netPnl, { sign: true, compact: true })}</em>
                  </div>
                  <div className="session-track" aria-hidden="true">
                    <span className={positive ? 'pos' : 'neg'} style={{ width: `${Math.max(4, (Math.abs(group.netPnl) / maxAbs) * 100)}%` }} />
                  </div>
                  <div className="session-sub">
                    <span>{formatR(group.totalR)} total</span>
                    <span>{money(group.avgPnl, { sign: true, compact: true })} avg / trade</span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="chart-note">Sessions come from the tag you choose on each trade.</p>
        </section>

        <section className="card span-xl-7 chart-card">
          <div className="card-head">
            <div>
              <span className="eyebrow">Shape of the tape</span>
              <h3>R-multiple distribution</h3>
            </div>
            <span className="soft-badge">{stats.count} closed</span>
          </div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={rData} margin={{ top: 12, right: 8, left: -18, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="rgba(242,234,219,0.08)" />
                <XAxis dataKey="name" tick={{ ...AXIS_TICK, fontSize: 10.5, fontFamily: "'IBM Plex Mono', monospace" }} tickLine={false} axisLine={false} interval={0} dy={8} />
                <YAxis allowDecimals={false} tick={{ ...AXIS_TICK, fontFamily: "'IBM Plex Mono', monospace" }} tickLine={false} axisLine={false} width={34} />
                <Tooltip content={<CountTooltip suffix="trades" />} cursor={{ fill: 'rgba(242,234,219,0.04)' }} />
                <Bar dataKey="count" radius={[5, 5, 0, 0]} maxBarSize={54} animationDuration={650}>
                  {rData.map((entry) => (
                    <Cell
                      key={entry.label}
                      fill={{ loss: '#e06b5c', neutral: '#8b9891', win: '#49c690', gold: '#d6ad63' }[entry.tone]}
                      fillOpacity={0.86}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="chart-note">A healthy tape has many small losses and a few outsized winners. Are your winners allowed to run?</p>
        </section>

        <section className="card span-xl-5 chart-card">
          <div className="card-head">
            <div>
              <span className="eyebrow">The gut check</span>
              <h3>Conviction vs. outcome</h3>
            </div>
          </div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={confidenceData} margin={{ top: 12, right: 8, left: -14, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="rgba(242,234,219,0.08)" />
                <XAxis dataKey="name" tick={{ ...AXIS_TICK, fontFamily: "'IBM Plex Mono', monospace" }} tickLine={false} axisLine={false} dy={8} />
                <YAxis tickFormatter={(v) => `${v}R`} tick={{ ...AXIS_TICK, fontFamily: "'IBM Plex Mono', monospace" }} tickLine={false} axisLine={false} width={44} />
                <Tooltip content={<ConfidenceTooltip currency={currency} />} cursor={{ fill: 'rgba(242,234,219,0.04)' }} />
                <ReferenceLine y={0} stroke="rgba(242,234,219,0.22)" />
                <Bar dataKey="avgRValue" radius={[5, 5, 0, 0]} maxBarSize={46} animationDuration={650}>
                  {confidenceData.map((entry) => (
                    <Cell key={entry.level} fill={entry.avgRValue >= 0 ? '#49c690' : '#e06b5c'} fillOpacity={0.86} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="chart-note">Average R for each conviction score. High conviction with poor results is a warning, not a badge.</p>
        </section>
      </div>
    </div>
  );
}
