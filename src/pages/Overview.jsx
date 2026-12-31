import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, ArrowUpRight, CircleDollarSign, Gauge, ShieldCheck, Target, TrendingDown } from 'lucide-react';
import MarketSessions from '../components/MarketSessions.jsx';
import TradingCalendar from '../components/Calendar.jsx';
import TradeThumb from '../components/TradeThumb.jsx';
import { DemoBanner, EmptyState, PageIntro, PeriodFilter } from '../components/Common.jsx';
import {
  buildEquitySeries,
  byPair,
  bySession,
  computeStats,
  filterByPeriod,
  plannedRR,
  rOf,
  sortByDateDesc,
} from '../utils/analytics.js';
import { formatMoney, formatPct, formatPrice, formatR, niceDate, toneClass } from '../utils/format.js';

function greetingForNow() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function roundRectPath(points, width, height, pad) {
  if (!points.length) return { line: '', area: '' };
  const values = points.map((p) => p.equity);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const coords = values.map((value, index) => {
    const x = pad + (index / Math.max(1, values.length - 1)) * (width - pad * 2);
    const y = pad + (1 - (value - min) / span) * (height - pad * 2);
    return [x, y];
  });
  const line = coords.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const area = `${line} L${coords[coords.length - 1][0].toFixed(1)} ${height} L${coords[0][0].toFixed(1)} ${height} Z`;
  return { line, area };
}

function HeroSpark({ series, currency }) {
  if (series.length < 2) return null;
  const first = series[0].equity;
  const last = series[series.length - 1].equity;
  const up = last >= first;
  const color = up ? '#49c690' : '#e06b5c';
  const { line, area } = roundRectPath(series, 360, 112, 8);
  return (
    <div className="hero-spark">
      <div className="hero-spark-head">
        <span className="micro-label">Account growth</span>
        <span className={`hero-spark-delta ${up ? 'pos' : 'neg'}`}>
          {up ? <ArrowUpRight size={14} /> : <TrendingDown size={14} />}
          {formatPct(first > 0 ? (last - first) / first : 0, { sign: true })}
        </span>
      </div>
      <svg viewBox="0 0 360 112" preserveAspectRatio="none" className="hero-spark-svg" aria-hidden="true">
        <defs>
          <linearGradient id="heroSparkFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.34" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#heroSparkFill)" />
        <path d={line} fill="none" stroke={color} strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <div className="hero-spark-foot">
        <span>Opened at {formatMoney(first, currency, { compact: true })}</span>
        <strong>Now {formatMoney(last, currency, { compact: true })}</strong>
      </div>
    </div>
  );
}

function EquityTooltip({ active, payload, mode, currency }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <span>{point.fullDate || 'Opening balance'}</span>
      <strong>{mode === 'equity' ? formatMoney(point.equity, currency) : formatR(point.r)}</strong>
      {point.pair && point.pair !== 'Opening balance' ? (
        <small>{point.pair} · {formatMoney(point.pnl, currency, { sign: true })}</small>
      ) : null}
    </div>
  );
}

function KpiCard({ icon, label, value, sub, tone = '', children }) {
  return (
    <div className="kpi-card">
      <div className="kpi-top">
        <span className="kpi-icon">{icon}</span>
        <span className="kpi-label">{label}</span>
      </div>
      <strong className={`kpi-value ${tone}`}>{value}</strong>
      <span className="kpi-sub">{sub}</span>
      {children}
    </div>
  );
}

function Donut({ value, label }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, value || 0));
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 128 128" className="donut-svg" aria-hidden="true">
        <circle cx="64" cy="64" r={radius} fill="none" stroke="rgba(242,234,219,0.09)" strokeWidth="9" />
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke="#d6ad63"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
          transform="rotate(-90 64 64)"
        />
      </svg>
      <div className="donut-center">
        <strong>{formatPct(clamped, { decimals: 0 })}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

export default function Overview({
  trades,
  settings,
  period,
  setPeriod,
  onAdd,
  onOpenTrade,
  onNavigate,
  onLoadDemo,
  onClearDemo,
  demoBusy,
  clearBusy,
  greetingName = 'Derrick',
}) {
  const [chartMode, setChartMode] = useState('equity');
  const [bookTab, setBookTab] = useState('recent');

  const currency = settings.currency;
  const money = (value, options = {}) => formatMoney(value, currency, options);

  const scoped = useMemo(() => filterByPeriod(trades, period), [trades, period]);
  const scopedClosed = useMemo(() => scoped.filter((t) => t.status === 'closed'), [scoped]);
  const stats = useMemo(() => computeStats(scoped, settings.startingBalance), [scoped, settings.startingBalance]);
  const series = useMemo(() => buildEquitySeries(scopedClosed, settings.startingBalance), [scopedClosed, settings.startingBalance]);
  const pairGroups = useMemo(() => byPair(scopedClosed).slice(0, 5), [scopedClosed]);
  const sessionGroups = useMemo(() => bySession(scopedClosed), [scopedClosed]);
  const recent = useMemo(() => sortByDateDesc(scopedClosed).slice(0, 5), [scopedClosed]);
  const openTrades = useMemo(() => sortByDateDesc(scoped.filter((t) => t.status === 'open')), [scoped]);
  const demoCount = useMemo(() => trades.filter((t) => t.sample).length, [trades]);

  const isEmpty = trades.length === 0;
  const verdict =
    stats.count === 0
      ? 'No closed trades in this window yet. Close a position or switch the period to see the full picture.'
      : stats.netPnl >= 0
        ? `The account is up ${money(stats.netPnl)} across ${stats.count} closed ${stats.count === 1 ? 'trade' : 'trades'}. Expectancy is ${money(stats.expectancy, { sign: true })} per trade.`
        : `The account is down ${money(Math.abs(stats.netPnl))} across ${stats.count} closed ${stats.count === 1 ? 'trade' : 'trades'}. The drawdown is ${formatPct(stats.maxDrawdownPct)} from peak.`;

  const header = (
    <PageIntro
      eyebrow="The big picture"
      title={`${greetingForNow()}, ${greetingName || 'Derrick'}.`}
      subtitle="Every entry tells a story. Here is what yours is saying."
    >
      <PeriodFilter value={period} onChange={setPeriod} />
    </PageIntro>
  );

  if (isEmpty) {
    return (
      <div className="page page-enter">
        {header}
        <EmptyState
          title="Your ledger starts with one trade."
          text="Log the setup, the prices, the chart and the lesson. The dashboard will turn those notes into a clear picture of your edge."
          onAdd={onAdd}
          onLoadDemo={onLoadDemo}
          demoBusy={demoBusy}
        />
      </div>
    );
  }

  const maxPair = Math.max(1, ...pairGroups.map((g) => Math.abs(g.netPnl)));
  const maxSession = Math.max(1, ...sessionGroups.map((g) => Math.abs(g.netPnl)));
  const profitFactorText = Number.isFinite(stats.profitFactor) ? stats.profitFactor.toFixed(2) : '∞';
  const planVsOff = Math.max(1, Math.abs(stats.planAvg), Math.abs(stats.offPlanAvg));
  const rMultiple = rOf(stats.bestTrade);

  return (
    <div className="page page-enter">
      {header}
      <DemoBanner count={demoCount} onClear={onClearDemo} busy={clearBusy} />

      <section className="hero-card">
        <div className="hero-top">
          <div className="hero-main">
            <span className="micro-label">Net P&amp;L · closed trades</span>
            <div className={`hero-pnl ${toneClass(stats.netPnl)}`}>{money(stats.netPnl, { sign: true })}</div>
            <div className="hero-chips">
              <span className={`hero-chip ${toneClass(stats.roi)}`}>{formatPct(stats.roi, { sign: true })} return</span>
              <span className="hero-chip">Balance {money(stats.finalEquity, { compact: true })}</span>
              <span className="hero-chip">{stats.count} closed {stats.count === 1 ? 'trade' : 'trades'}</span>
            </div>
            <p className="hero-line">{verdict}</p>
          </div>
          <HeroSpark series={series} currency={currency} />
        </div>
        <div className="hero-rule" />
        <MarketSessions />
      </section>

      <div className="kpi-grid">
        <KpiCard
          icon={<Target size={18} />}
          label="Win rate"
          value={formatPct(stats.winRate)}
          sub={`${stats.wins} wins · ${stats.losses} losses${stats.breakeven ? ` · ${stats.breakeven} flat` : ''}`}
        >
          <div className="kpi-split" aria-hidden="true">
            <span className="win" style={{ flexGrow: Math.max(stats.wins, 0.001) }} />
            <span className="loss" style={{ flexGrow: Math.max(stats.losses, 0.001) }} />
            <span className="flat" style={{ flexGrow: Math.max(stats.breakeven, 0.001) }} />
          </div>
        </KpiCard>
        <KpiCard
          icon={<Gauge size={18} />}
          label="Profit factor"
          value={profitFactorText}
          sub={`${money(stats.grossProfit, { compact: true })} won vs ${money(stats.grossLoss, { compact: true })} lost`}
        >
          <div className="kpi-meter" aria-hidden="true">
            <span style={{ width: `${Number.isFinite(stats.profitFactor) ? Math.min(100, (stats.profitFactor / 3) * 100) : 100}%` }} />
          </div>
        </KpiCard>
        <KpiCard
          icon={<CircleDollarSign size={18} />}
          label="Expectancy / trade"
          value={money(stats.expectancy, { sign: true })}
          sub={`${formatR(stats.avgR)} average R per trade`}
          tone={toneClass(stats.expectancy)}
        >
          <div className="kpi-foot-row">
            <span>Avg win <strong>{money(stats.avgWin, { compact: true })}</strong></span>
            <span>Avg loss <strong>{money(stats.avgLoss, { compact: true })}</strong></span>
          </div>
        </KpiCard>
        <KpiCard
          icon={<ShieldCheck size={18} />}
          label="Max drawdown"
          value={formatPct(-stats.maxDrawdownPct)}
          sub={`${money(stats.maxDrawdown)} fall from the peak`}
          tone={stats.maxDrawdown > 0 ? 'neg' : ''}
        >
          <div className="kpi-meter danger" aria-hidden="true">
            <span style={{ width: `${Math.min(100, stats.maxDrawdownPct * 400)}%` }} />
          </div>
        </KpiCard>
      </div>

      <div className="dash-grid">
        <section className="card span-xl-8 equity-card">
          <div className="card-head">
            <div>
              <span className="eyebrow">Account trajectory</span>
              <h3>The equity curve</h3>
            </div>
            <div className="segmented segmented-sm" role="group" aria-label="Chart view">
              <button type="button" className={chartMode === 'equity' ? 'active' : ''} onClick={() => setChartMode('equity')} aria-pressed={chartMode === 'equity'}>
                Equity
              </button>
              <button type="button" className={chartMode === 'r' ? 'active' : ''} onClick={() => setChartMode('r')} aria-pressed={chartMode === 'r'}>
                Cumulative R
              </button>
            </div>
          </div>
          <div className="chart-meta">
            <span>Opening <strong>{money(settings.startingBalance)}</strong></span>
            <ArrowRight size={13} />
            <span>Now <strong>{money(stats.finalEquity)}</strong></span>
            <span className={`chart-meta-pill ${toneClass(stats.netPnl)}`}>{formatR(stats.totalR)} total</span>
          </div>
          <div className="chart-wrap">
            {stats.count > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={series} margin={{ top: 14, right: 10, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="equityFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={chartMode === 'equity' ? '#d6ad63' : '#49c690'} stopOpacity="0.3" />
                      <stop offset="100%" stopColor={chartMode === 'equity' ? '#d6ad63' : '#49c690'} stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="rgba(242,234,219,0.08)" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#7f8d86', fontSize: 11, fontFamily: "'IBM Plex Mono', monospace" }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={30}
                    dy={8}
                  />
                  <YAxis
                    tickFormatter={(value) => (chartMode === 'equity' ? money(value, { compact: true }) : `${value}R`)}
                    tick={{ fill: '#7f8d86', fontSize: 11, fontFamily: "'IBM Plex Mono', monospace" }}
                    tickLine={false}
                    axisLine={false}
                    width={58}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip content={<EquityTooltip mode={chartMode} currency={currency} />} cursor={{ stroke: 'rgba(214,173,99,0.4)', strokeDasharray: '4 4' }} />
                  <Area
                    type="monotone"
                    dataKey={chartMode === 'equity' ? 'equity' : 'r'}
                    stroke={chartMode === 'equity' ? '#d6ad63' : '#49c690'}
                    strokeWidth={2.2}
                    fill="url(#equityFill)"
                    baseValue="dataMin"
                    dot={false}
                    activeDot={{ r: 4, fill: '#0b110f', stroke: chartMode === 'equity' ? '#d6ad63' : '#49c690', strokeWidth: 2 }}
                    animationDuration={700}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="chart-empty">
                <strong>No curve to draw yet.</strong>
                <span>Close a trade in this period and the line will begin here.</span>
              </div>
            )}
          </div>
        </section>

        <section className="card span-xl-4 book-card">
          <div className="card-head book-head">
            <div>
              <span className="eyebrow">Latest activity</span>
              <h3>The tape</h3>
            </div>
            <div className="mini-tabs" role="tablist" aria-label="Trade activity">
              <button type="button" role="tab" aria-selected={bookTab === 'recent'} className={bookTab === 'recent' ? 'active' : ''} onClick={() => setBookTab('recent')}>
                Recent
              </button>
              <button type="button" role="tab" aria-selected={bookTab === 'open'} className={bookTab === 'open' ? 'active' : ''} onClick={() => setBookTab('open')}>
                Open <span>{openTrades.length}</span>
              </button>
            </div>
          </div>

          {bookTab === 'recent' ? (
            recent.length ? (
              <div className="tape-list">
                {recent.map((trade) => (
                  <button type="button" className="tape-row" key={trade.id} onClick={() => onOpenTrade(trade)}>
                    <TradeThumb trade={trade} size="sm" />
                    <span className="tape-main">
                      <strong>{trade.pair} <em className={`side-dot ${trade.direction}`}>{trade.direction === 'long' ? 'Long' : 'Short'}</em></strong>
                      <span>{trade.setup} · {niceDate(trade.date)}</span>
                    </span>
                    <span className="tape-right">
                      <strong className={toneClass(trade.pnl)}>{money(trade.pnl, { sign: true })}</strong>
                      <span className={toneClass(rOf(trade))}>{formatR(rOf(trade))}</span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="inline-empty book-empty">
                <strong>No closed trades here.</strong>
                <span>Change the period, or record a trade to start the tape.</span>
              </div>
            )
          ) : openTrades.length ? (
            <div className="tape-list">
              {openTrades.map((trade) => {
                const rr = plannedRR(trade);
                return (
                  <button type="button" className="tape-row open-tape-row" key={trade.id} onClick={() => onOpenTrade(trade)}>
                    <TradeThumb trade={trade} size="sm" />
                    <span className="tape-main">
                      <strong>{trade.pair} <em className={`side-dot ${trade.direction}`}>{trade.direction === 'long' ? 'Long' : 'Short'}</em></strong>
                      <span>{trade.setup} · Entry {formatPrice(trade.entry, trade.pair)}</span>
                    </span>
                    <span className="tape-right">
                      <strong className="open-plan">{rr ? `1 : ${rr.toFixed(2)}` : 'Open'}</strong>
                      <span>Risk {money(trade.risk, { compact: true })}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="inline-empty book-empty">
              <strong>Flat is a position.</strong>
              <span>No open trades in this period. The next setup will show up here.</span>
            </div>
          )}

          <button type="button" className="text-link card-foot-link" onClick={() => onNavigate('journal')}>
            Open the full journal <ArrowRight size={14} />
          </button>
        </section>

        <section className="card span-xl-7 pair-card">
          <div className="card-head">
            <div>
              <span className="eyebrow">Where the money moves</span>
              <h3>Edge by instrument</h3>
            </div>
            <button type="button" className="text-link" onClick={() => onNavigate('edge')}>
              Full breakdown <ArrowRight size={14} />
            </button>
          </div>
          {pairGroups.length ? (
            <div className="pair-list">
              {pairGroups.map((group) => {
                const positive = group.netPnl >= 0;
                const width = Math.max(3, (Math.abs(group.netPnl) / maxPair) * 50);
                return (
                  <div className="pair-row" key={group.key}>
                    <div className="pair-name">
                      <strong>{group.key}</strong>
                      <span>{group.count} {group.count === 1 ? 'trade' : 'trades'} · {formatPct(group.winRate, { decimals: 0 })} win</span>
                    </div>
                    <div className="diverging-track" aria-hidden="true">
                      <span className="diverging-center" />
                      <span
                        className={`diverging-bar ${positive ? 'pos' : 'neg'}`}
                        style={{ width: `${width}%`, ...(positive ? { left: '50%' } : { right: '50%' }) }}
                      />
                    </div>
                    <span className={`pair-pnl ${toneClass(group.netPnl)}`}>{money(group.netPnl, { sign: true, compact: true })}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="inline-empty">
              <strong>No closed trades in this period.</strong>
              <span>Instrument performance appears after your first close.</span>
            </div>
          )}
        </section>

        <section className="card span-xl-5 discipline-card">
          <div className="card-head">
            <div>
              <span className="eyebrow">The multiplier</span>
              <h3>Discipline</h3>
            </div>
            <span className="soft-badge"><ShieldCheck size={13} /> Plan adherence</span>
          </div>
          <div className="discipline-body">
            <Donut value={stats.disciplineRate} label="by the book" />
            <div className="discipline-copy">
              <strong className="discipline-headline">
                {stats.count ? `${stats.planCount} of ${stats.count} trades followed the plan.` : 'No closed trades yet.'}
              </strong>
              <span className="discipline-sub">Rule-following is the one edge you control. Bars show average P&amp;L per trade.</span>
              {stats.count ? (
                <div className="discipline-bars">
                  <div className="disc-bar-row">
                    <div>
                      <span>By the book</span>
                      <strong className={toneClass(stats.planAvg)}>{money(stats.planAvg, { sign: true })}</strong>
                    </div>
                    <div className="disc-track" aria-hidden="true">
                      <span className={stats.planAvg >= 0 ? 'pos' : 'neg'} style={{ width: `${Math.max(3, (Math.abs(stats.planAvg) / planVsOff) * 100)}%` }} />
                    </div>
                  </div>
                  <div className="disc-bar-row">
                    <div>
                      <span>Off-plan</span>
                      <strong className={stats.offPlanCount ? toneClass(stats.offPlanAvg) : ''}>
                        {stats.offPlanCount ? money(stats.offPlanAvg, { sign: true }) : 'None logged'}
                      </strong>
                    </div>
                    <div className="disc-track" aria-hidden="true">
                      <span className={stats.offPlanAvg >= 0 ? 'pos' : 'neg'} style={{ width: `${stats.offPlanCount ? Math.max(3, (Math.abs(stats.offPlanAvg) / planVsOff) * 100) : 0}%` }} />
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <div className="span-xl-8 calendar-slot">
          <TradingCalendar trades={trades} currency={currency} />
        </div>

        <section className="card span-xl-4 session-card">
          <div className="card-head">
            <div>
              <span className="eyebrow">When you perform</span>
              <h3>Session rhythm</h3>
            </div>
          </div>
          {sessionGroups.length ? (
            <div className="session-bars">
              {sessionGroups.map((group) => {
                const positive = group.netPnl >= 0;
                return (
                  <div className="session-bar-row" key={group.key}>
                    <div className="session-bar-head">
                      <strong>{group.key}</strong>
                      <span>{group.count} {group.count === 1 ? 'trade' : 'trades'} · {formatPct(group.winRate, { decimals: 0 })} win</span>
                      <em className={toneClass(group.netPnl)}>{money(group.netPnl, { sign: true, compact: true })}</em>
                    </div>
                    <div className="session-track" aria-hidden="true">
                      <span className={positive ? 'pos' : 'neg'} style={{ width: `${Math.max(4, (Math.abs(group.netPnl) / maxSession) * 100)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="inline-empty">
              <strong>No sessions to compare.</strong>
              <span>Log the session on each trade to see when you trade at your best.</span>
            </div>
          )}
          {stats.bestTrade ? (
            <div className="session-best">
              <span className="micro-label">Best single trade</span>
              <button type="button" className="best-trade" onClick={() => onOpenTrade(stats.bestTrade)}>
                <span>
                  <strong>{stats.bestTrade.pair}</strong>
                  <small>{stats.bestTrade.setup} · {formatR(rMultiple)}</small>
                </span>
                <em className="pos">{money(stats.bestTrade.pnl, { sign: true })}</em>
              </button>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
