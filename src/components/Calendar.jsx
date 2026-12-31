import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { dailyBreakdown, monthMatrix, sortClosedAsc } from '../utils/analytics.js';
import { formatMoney, isoDate, todayISO } from '../utils/format.js';

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function TradingCalendar({ trades, currency }) {
  const today = new Date();
  const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const [cursor, setCursor] = useState(currentMonth);

  const closed = useMemo(() => sortClosedAsc(trades), [trades]);
  const daily = useMemo(() => dailyBreakdown(closed), [closed]);
  const cells = useMemo(() => monthMatrix(cursor.getFullYear(), cursor.getMonth()), [cursor]);

  const monthPrefix = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
  const monthDays = Array.from(daily.entries()).filter(([date]) => date.startsWith(monthPrefix));
  const monthPnl = monthDays.reduce((total, [, entry]) => total + entry.pnl, 0);
  const greenDays = monthDays.filter(([, entry]) => entry.pnl > 0).length;
  const tradedDays = monthDays.length;
  const maxAbs = Math.max(1, ...monthDays.map(([, entry]) => Math.abs(entry.pnl)));
  const todayIso = todayISO();
  const atCurrentMonth = cursor.getFullYear() === currentMonth.getFullYear() && cursor.getMonth() === currentMonth.getMonth();

  const shiftMonth = (delta) => {
    setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <section className="card calendar-card">
      <div className="card-head calendar-head">
        <div>
          <span className="eyebrow">Month by month</span>
          <h3>Consistency calendar</h3>
        </div>
        <div className="calendar-nav">
          <button type="button" className="icon-btn" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            <ChevronLeft size={18} />
          </button>
          <span className="calendar-month-label">{monthLabel}</span>
          <button type="button" className="icon-btn" onClick={() => shiftMonth(1)} aria-label="Next month" disabled={atCurrentMonth}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="calendar-weekdays" aria-hidden="true">
        {WEEKDAY_LABELS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>

      <div className="calendar-grid">
        {cells.map((cell, index) => {
          if (!cell) return <div className="calendar-cell is-empty" key={`empty-${index}`} aria-hidden="true" />;
          const entry = daily.get(cell.iso);
          let style;
          if (entry) {
            const strength = Math.max(0.1, Math.min(1, Math.abs(entry.pnl) / maxAbs));
            const alpha = 0.1 + strength * 0.24;
            const rgb = entry.pnl > 0 ? '73, 198, 144' : entry.pnl < 0 ? '224, 107, 92' : '201, 163, 90';
            style = { backgroundColor: `rgba(${rgb}, ${alpha})` };
          }
          const isToday = cell.iso === todayIso;
          const title = entry
            ? `${cell.iso}: ${formatMoney(entry.pnl, currency, { sign: true })} from ${entry.count} closed ${entry.count === 1 ? 'trade' : 'trades'}`
            : cell.iso;
          return (
            <div
              className={`calendar-cell ${entry ? 'has-trade' : ''} ${isToday ? 'is-today' : ''} ${entry ? (entry.pnl > 0 ? 'pos' : entry.pnl < 0 ? 'neg' : 'flat') : ''}`}
              key={cell.iso}
              style={style}
              title={title}
            >
              <span className="calendar-day">{cell.day}</span>
              {entry ? (
                <span className="calendar-pnl">
                  {formatMoney(entry.pnl, currency, { compact: true, sign: true })}
                  <small>{entry.count} {entry.count === 1 ? 'trade' : 'trades'}</small>
                </span>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="calendar-foot">
        <div>
          <span>Month P&amp;L</span>
          <strong className={monthPnl > 0 ? 'pos' : monthPnl < 0 ? 'neg' : 'flat'}>{formatMoney(monthPnl, currency, { sign: true })}</strong>
        </div>
        <div>
          <span>Green days</span>
          <strong>{greenDays}</strong>
        </div>
        <div>
          <span>Traded days</span>
          <strong>{tradedDays}</strong>
        </div>
      </div>
    </section>
  );
}
