import { useEffect, useState } from 'react';
import { MARKET_SESSIONS } from '../data/constants.js';

function readSession(session, now) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: session.timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type)?.value || '';
  const weekday = get('weekday');
  const hour = Number(get('hour'));
  const minute = Number(get('minute'));
  const minutes = hour * 60 + minute;
  const weekdayOpen = !['Sat', 'Sun'].includes(weekday);
  const open = weekdayOpen && minutes >= session.open && minutes < session.close;
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: session.timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);
  return { open, time, weekday };
}

export default function MarketSessions() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const sessions = MARKET_SESSIONS.map((session) => ({ ...session, ...readSession(session, now) }));
  const openCount = sessions.filter((s) => s.open).length;

  return (
    <div className="market-sessions">
      <div className="market-sessions-head">
        <div>
          <span className="micro-label">Market pulse</span>
          <strong>{openCount > 0 ? `${openCount} ${openCount === 1 ? 'hub' : 'hubs'} open` : 'Weekend calm'}</strong>
        </div>
        <span className="market-sessions-note">Local time in each hub</span>
      </div>
      <div className="market-sessions-grid">
        {sessions.map((session) => (
          <div className={`session-chip ${session.open ? 'is-open' : ''}`} key={session.name}>
            <span className="session-dot" aria-hidden="true" />
            <div className="session-copy">
              <span className="session-name">{session.name}</span>
              <span className="session-time">{session.time}</span>
            </div>
            <span className="session-state">{session.open ? 'Open' : 'Closed'}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
