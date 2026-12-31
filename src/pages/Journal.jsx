import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, CircleSlash, Image as ImageIcon, Plus, Search, SearchX } from 'lucide-react';
import TradeThumb from '../components/TradeThumb.jsx';
import { DemoBanner, EmptyState, PageIntro } from '../components/Common.jsx';
import {
  PERIODS,
  computeStats,
  filterByPeriod,
  plannedRR,
  rOf,
  sortByDateDesc,
} from '../utils/analytics.js';
import { formatDate, formatMoney, formatPct, formatPrice, formatR, niceDate, toneClass } from '../utils/format.js';

const OUTCOMES = [
  { value: 'all', label: 'All outcomes' },
  { value: 'wins', label: 'Winners' },
  { value: 'losses', label: 'Losers' },
  { value: 'flat', label: 'Break-even' },
];

const DEFAULT_FILTERS = {
  status: 'all',
  query: '',
  pair: 'all',
  setup: 'all',
  outcome: 'all',
  period: 'all',
};

export default function Journal({
  trades,
  settings,
  onAdd,
  onOpenTrade,
  onEditTrade,
  onClearDemo,
  onLoadDemo,
  demoBusy,
  clearBusy,
}) {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const currency = settings.currency;
  const money = (value, options = {}) => formatMoney(value, currency, options);

  const overall = useMemo(() => computeStats(trades, settings.startingBalance), [trades, settings.startingBalance]);
  const demoCount = useMemo(() => trades.filter((t) => t.sample).length, [trades]);
  const openCount = trades.filter((t) => t.status === 'open').length;
  const chartCount = trades.reduce((total, t) => total + (t.screenshots?.length || 0), 0);

  const presentPairs = useMemo(() => Array.from(new Set(trades.map((t) => t.pair))).sort(), [trades]);
  const presentSetups = useMemo(() => Array.from(new Set(trades.map((t) => t.setup || 'Other'))).sort(), [trades]);

  const filtered = useMemo(() => {
    const byPeriod = filterByPeriod(trades, filters.period);
    const needle = filters.query.trim().toLowerCase();
    const result = byPeriod.filter((trade) => {
      if (filters.status !== 'all' && trade.status !== filters.status) return false;
      if (filters.pair !== 'all' && trade.pair !== filters.pair) return false;
      if (filters.setup !== 'all' && (trade.setup || 'Other') !== filters.setup) return false;
      if (filters.outcome !== 'all') {
        if (trade.status !== 'closed') return false;
        const pnl = Number(trade.pnl) || 0;
        if (filters.outcome === 'wins' && pnl <= 0) return false;
        if (filters.outcome === 'losses' && pnl >= 0) return false;
        if (filters.outcome === 'flat' && pnl !== 0) return false;
      }
      if (needle) {
        const haystack = [
          trade.pair,
          trade.setup,
          trade.timeframe,
          trade.session,
          trade.mood,
          trade.thesis,
          trade.review,
          ...(trade.tags || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
    return sortByDateDesc(result);
  }, [trades, filters]);

  const hasActiveFilters = Object.keys(DEFAULT_FILTERS).some((key) => filters[key] !== DEFAULT_FILTERS[key]);
  const setFilter = (key, value) => setFilters((prev) => ({ ...prev, [key]: value }));
  const clearFilters = () => setFilters(DEFAULT_FILTERS);

  const header = (
    <PageIntro
      eyebrow="The trade journal"
      title="Every trade leaves a trace."
      subtitle="Setups, screenshots, prices and the lesson. All in one place, in your own words."
    >
      <button type="button" className="btn btn-gold" onClick={onAdd}>
        <Plus size={17} strokeWidth={2.4} />
        Record a trade
      </button>
    </PageIntro>
  );

  if (!trades.length) {
    return (
      <div className="page page-enter">
        {header}
        <EmptyState
          title="The first page is blank. Let's fix that."
          text="Add a setup, attach the chart, and write a line about what you saw. Your future self will thank you."
          onAdd={onAdd}
          onLoadDemo={onLoadDemo}
          demoBusy={demoBusy}
        />
      </div>
    );
  }

  const statusTabs = [
    { value: 'all', label: 'All', count: trades.length },
    { value: 'closed', label: 'Closed', count: trades.filter((t) => t.status === 'closed').length },
    { value: 'open', label: 'Open', count: openCount },
  ];

  return (
    <div className="page page-enter">
      {header}
      <DemoBanner count={demoCount} onClear={onClearDemo} busy={clearBusy} />

      <div className="journal-summary">
        <div>
          <span>Net P&amp;L · all closed</span>
          <strong className={toneClass(overall.netPnl)}>{money(overall.netPnl, { sign: true })}</strong>
        </div>
        <div>
          <span>Closed trades</span>
          <strong>{overall.count}</strong>
          <small>{formatPct(overall.winRate, { decimals: 0 })} win rate</small>
        </div>
        <div>
          <span>Open positions</span>
          <strong>{openCount}</strong>
          <small>Risk still in the market</small>
        </div>
        <div>
          <span>Charts saved</span>
          <strong>{chartCount}</strong>
          <small>Across {trades.length} records</small>
        </div>
      </div>

      <section className="filter-card" aria-label="Journal filters">
        <div className="filter-row filter-row-top">
          <div className="status-tabs" role="tablist" aria-label="Filter by status">
            {statusTabs.map((tab) => (
              <button
                type="button"
                key={tab.value}
                role="tab"
                aria-selected={filters.status === tab.value}
                className={filters.status === tab.value ? 'active' : ''}
                onClick={() => setFilter('status', tab.value)}
              >
                {tab.label} <span>{tab.count}</span>
              </button>
            ))}
          </div>
          <label className="search-box">
            <Search size={16} />
            <span className="sr-only">Search trades</span>
            <input
              type="search"
              value={filters.query}
              onChange={(event) => setFilter('query', event.target.value)}
              placeholder="Search pair, setup, tag or note…"
            />
          </label>
        </div>
        <div className="filter-row filter-row-bottom">
          <select value={filters.pair} onChange={(event) => setFilter('pair', event.target.value)} aria-label="Filter by instrument">
            <option value="all">All instruments</option>
            {presentPairs.map((pair) => (
              <option key={pair} value={pair}>{pair}</option>
            ))}
          </select>
          <select value={filters.setup} onChange={(event) => setFilter('setup', event.target.value)} aria-label="Filter by setup">
            <option value="all">All setups</option>
            {presentSetups.map((setup) => (
              <option key={setup} value={setup}>{setup}</option>
            ))}
          </select>
          <select value={filters.outcome} onChange={(event) => setFilter('outcome', event.target.value)} aria-label="Filter by outcome">
            {OUTCOMES.map((outcome) => (
              <option key={outcome.value} value={outcome.value}>{outcome.label}</option>
            ))}
          </select>
          <select value={filters.period} onChange={(event) => setFilter('period', event.target.value)} aria-label="Filter by period">
            {PERIODS.map((period) => (
              <option key={period.value} value={period.value}>{period.label}</option>
            ))}
          </select>
          {hasActiveFilters ? (
            <button type="button" className="text-link clear-link" onClick={clearFilters}>
              Clear filters
            </button>
          ) : null}
          <span className="filter-count">
            {filtered.length} of {trades.length} {trades.length === 1 ? 'record' : 'records'}
          </span>
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="card filter-empty">
          <span className="filter-empty-icon"><SearchX size={24} /></span>
          <h3>No trades match these filters.</h3>
          <p>Try a different period or instrument. Your records are still here.</p>
          <button type="button" className="btn btn-ghost" onClick={clearFilters}>Clear all filters</button>
        </div>
      ) : (
        <>
          <div className="card table-card ledger-desktop">
            <div className="table-scroll">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Trade</th>
                    <th>Playbook</th>
                    <th>Entry → Exit</th>
                    <th>R</th>
                    <th>P&amp;L</th>
                    <th>Plan</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((trade) => {
                    const closed = trade.status === 'closed';
                    const r = rOf(trade);
                    const rr = plannedRR(trade);
                    return (
                      <tr
                        key={trade.id}
                        tabIndex={0}
                        role="button"
                        aria-label={`Open ${trade.pair} ${trade.direction} trade from ${formatDate(trade.date, { year: true })}`}
                        onClick={() => onOpenTrade(trade)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onOpenTrade(trade);
                          }
                        }}
                      >
                        <td>
                          <div className="trade-cell">
                            <TradeThumb trade={trade} size="sm" />
                            <div>
                              <strong>{trade.pair}</strong>
                              <span className={`side-text ${trade.direction}`}>
                                {trade.direction === 'long' ? 'Long' : 'Short'} · {closed ? 'Closed' : 'Open'}
                                {(trade.screenshots?.length || 0) > 0 ? (
                                  <em className="shot-count"><ImageIcon size={11} /> {trade.screenshots.length}</em>
                                ) : null}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <strong className="cell-strong">{trade.setup || 'Other'}</strong>
                          <span className="cell-sub">{trade.timeframe} · {trade.session}</span>
                        </td>
                        <td>
                          <span className="price-flow">
                            {formatPrice(trade.entry, trade.pair)}
                            <ArrowRight size={12} />
                            {closed ? formatPrice(trade.exit, trade.pair) : trade.target ? formatPrice(trade.target, trade.pair) : '—'}
                          </span>
                          <span className="cell-sub">{closed ? 'entry to exit' : trade.target ? 'entry to target' : 'exit pending'}</span>
                        </td>
                        <td>
                          <span className={`mono-strong ${r === null ? '' : toneClass(r)}`}>{r === null ? '—' : formatR(r)}</span>
                          {!closed && rr ? <span className="cell-sub">plan 1:{rr.toFixed(2)}</span> : null}
                        </td>
                        <td>
                          {closed ? (
                            <span className={`mono-strong ${toneClass(trade.pnl)}`}>{money(trade.pnl, { sign: true })}</span>
                          ) : (
                            <span className="open-label">Open</span>
                          )}
                        </td>
                        <td>
                          {trade.followedPlan ? (
                            <span className="plan-ok"><CheckCircle2 size={14} /> Yes</span>
                          ) : (
                            <span className="plan-bad"><CircleSlash size={14} /> No</span>
                          )}
                        </td>
                        <td>
                          <span className="date-cell">{formatDate(trade.date)}</span>
                          <span className="cell-sub">{formatDate(trade.date, { year: true }).split(', ')[1]}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="table-foot">
              <span>Tap any row to open the full record.</span>
              <span>Sorted by newest first</span>
            </div>
          </div>

          <div className="ledger-cards">
            {filtered.map((trade) => {
              const closed = trade.status === 'closed';
              const r = rOf(trade);
              return (
                <button type="button" className="ledger-card" key={trade.id} onClick={() => onOpenTrade(trade)}>
                  <TradeThumb trade={trade} size="md" />
                  <span className="ledger-card-main">
                    <span className="ledger-card-top">
                      <strong>{trade.pair}</strong>
                      <em className={`side-text ${trade.direction}`}>{trade.direction === 'long' ? 'Long' : 'Short'}</em>
                      <span className={`status-pill ${closed ? 'closed' : 'open'}`}>{closed ? 'Closed' : 'Open'}</span>
                    </span>
                    <span className="ledger-card-setup">{trade.setup} · {trade.timeframe} · {trade.session}</span>
                    <span className="ledger-card-prices">
                      {formatPrice(trade.entry, trade.pair)} <ArrowRight size={11} /> {closed ? formatPrice(trade.exit, trade.pair) : trade.target ? formatPrice(trade.target, trade.pair) : '—'}
                    </span>
                  </span>
                  <span className="ledger-card-right">
                    {closed ? (
                      <strong className={toneClass(trade.pnl)}>{money(trade.pnl, { sign: true })}</strong>
                    ) : (
                      <strong className="open-label">Open</strong>
                    )}
                    <small className={r === null ? '' : toneClass(r)}>{r === null ? (plannedRR(trade) ? `Plan 1:${plannedRR(trade).toFixed(2)}` : '—') : formatR(r)}</small>
                    <small className="ledger-card-date">{niceDate(trade.date)}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
