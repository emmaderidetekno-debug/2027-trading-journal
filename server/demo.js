import { randomUUID } from 'node:crypto';

function isoDaysAgo(days) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const DECIMALS = {
  XAUUSD: 2,
  XAGUSD: 3,
  EURUSD: 5,
  GBPUSD: 5,
  AUDUSD: 5,
  NZDUSD: 5,
  USDJPY: 3,
  USDCHF: 5,
  USDCAD: 5,
  GBPJPY: 3,
  EURJPY: 3,
  BTCUSD: 2,
  ETHUSD: 2,
  SOLUSD: 2,
  NAS100: 2,
  US30: 1,
  SPX500: 2,
  USOIL: 2,
};

const round = (value, decimals) => Number(value.toFixed(decimals));

/*
 * Closed tape. Each row:
 * [daysAgo, pair, direction, setup, session, timeframe, entry, stopDistance, targetRR,
 *  resultR, risk, followedPlan, confidence, mood, entryPrice, thesis, review, tags]
 */
const CLOSED = [
  [0, 'XAUUSD', 'long', 'Breakout', 'London', 'M15', 3348.5, 9.5, 2.6, 2.2, 125, true, 4, 'Focused', 'London swept the Asian high, then held above 3344 on the retest. I entered on the first higher low with the session bias aligned.', 'Textbook execution. I moved to break-even at 1R and let the runner work into the London fix.', ['A+ setup', 'Breakout']],
  [1, 'EURUSD', 'short', 'Liquidity Sweep', 'New York', 'M5', 1.0862, 0.0032, 2.2, -1, 110, true, 3, 'Calm', 'Price ran stops above the New York open high and rejected the 1.0880 offer. I sold the first lower high.', 'The level was right but my stop was too tight for the news candle. Give this setup one more 0.5R of room.', ['Stopped out', 'News']],
  [2, 'BTCUSD', 'long', 'Pullback', 'New York', 'H1', 91850, 1450, 2.4, 1.6, 140, true, 4, 'Confident', 'Daily trend was higher and price was reclaiming the weekly value area. I bought the first higher low after the impulse.', 'Took partials too early. The plan said hold to 2R; I closed at 1.6R because the tape felt heavy.', ['Runner cut', 'Trend']],
  [3, 'GBPUSD', 'long', 'Breakout', 'London', 'M15', 1.2721, 0.0042, 2.0, -1, 100, true, 3, 'Focused', 'Bull flag under 1.2730 with London opening range pressure. Entry above the flag high.', 'False break. No follow-through in the first five minutes, yet I stayed in. The stop did its job.', ['False break']],
  [4, 'XAUUSD', 'long', 'Pullback', 'London/NY Overlap', 'M5', 3356.2, 8.8, 2.8, 2.8, 120, true, 5, 'Focused', 'Strong New York impulse, then a clean pullback into the 3355 demand zone. I entered on the reclaim candle.', 'Best trade of the tape. I sat on my hands and let the full target fill without touching the ticket.', ['A+ setup', 'Patience']],
  [5, 'NAS100', 'short', 'Supply & Demand', 'New York', 'M5', 24820, 62, 2.0, -1, 130, true, 3, 'Anxious', 'Supply zone at 24,850 held on the first test. I shorted the rejection wick.', 'I was early. The zone broke and I was stopped before the real reversal. Wait for the lower high next time.', ['Early entry']],
  [6, 'XAUUSD', 'short', 'Range', 'Asia', 'M15', 3352.8, 7.5, 1.5, 1.2, 100, false, 2, 'Bored', 'Slow Asian session. I shorted the top of the range because I wanted to be in a trade.', 'This was not in my playbook. It worked, but the process was wrong. A win does not make it a good trade.', ['Off-plan', 'FOMO']],
  [7, 'EURUSD', 'long', 'Pullback', 'London', 'M15', 1.0845, 0.0029, 2.2, 1.9, 110, true, 4, 'Calm', 'H4 was bullish above 1.0820. London retested the broken resistance and printed an engulfing candle.', 'Calm entry at the level, not in the middle of the move. I trailed the stop behind the 15-minute swings.', ['Trend', 'Patience']],
  [8, 'US30', 'long', 'Trend Continuation', 'New York', 'M15', 47180, 95, 1.8, -1, 120, true, 3, 'Confident', 'Index opened higher and held VWAP. I bought the first pullback with a tight risk.', 'The open was choppy and I was chasing. The setup needed a higher low, not just a green candle.', ['Chased']],
  [9, 'BTCUSD', 'long', 'Breakout', 'London/NY Overlap', 'H1', 92400, 1350, 2.8, 3.1, 150, true, 5, 'Focused', 'Six-hour compression under 92,800 with rising open interest. I bought the close above the range high.', 'Full plan, full target. I added once on the retest and sized both legs inside the 1% risk cap.', ['A+ setup', 'Runner']],
  [10, 'GBPJPY', 'short', 'Liquidity Sweep', 'London', 'M15', 198.42, 0.78, 2.0, 1.5, 100, true, 4, 'Focused', 'Asian high swept in the first London hour, then price closed back inside the range. I sold the retest.', 'Managed well. I took 1.5R as momentum slowed into the 198.00 round number.', ['Liquidity']],
  [11, 'XAUUSD', 'long', 'Pullback', 'London', 'M5', 3341.7, 8.4, 2.2, 2.0, 125, true, 4, 'Calm', 'H1 uptrend intact. Price pulled into 3340 and printed a double bottom on the five-minute chart.', 'Held through the pullback in my favor and closed at target. Good patience.', ['Trend', 'A+ setup']],
  [12, 'EURUSD', 'short', 'Breakout', 'New York', 'M15', 1.0838, 0.003, 2.0, -1, 100, true, 2, 'Anxious', 'Range low broke after the US data. I entered the breakdown candle.', 'Late entry after the first impulse. The retest was the entry, not the break itself. Small loss, clear lesson.', ['Late entry']],
  [13, 'XAGUSD', 'long', 'Range', 'London', 'M15', 41.32, 0.36, 1.6, -1, 90, true, 2, 'Bored', 'Silver was coiling under 41.50 and I tried an early range break.', 'No expansion, no trade. I was bored and paid for it. Add a volume filter to this setup.', ['Range', 'Impatient']],
  [14, 'ETHUSD', 'long', 'Pullback', 'New York', 'H1', 3128, 58, 2.4, 1.8, 100, true, 4, 'Calm', 'ETH held above the weekly open and made a higher low after the impulse. Entered on the reclaim of 3140.', 'Good entry. Took profit at 1.8R ahead of the US close. Plan allowed a partial, so this was fine.', ['Trend', 'Partial']],
  [15, 'GBPUSD', 'short', 'Liquidity Sweep', 'London', 'M5', 1.2688, 0.0038, 2.4, 2.3, 110, true, 5, 'Focused', 'Stops above the Asian high were taken, then price rejected 1.2700 with a strong bearish engulfing.', 'Everything aligned: level, session and risk. I let the full position run to target.', ['A+ setup', 'Liquidity']],
  [16, 'NAS100', 'long', 'Breakout', 'New York', 'M5', 24740, 58, 2.0, 1.4, 125, true, 3, 'Confident', 'Opening range high broke with tech leading. I entered on the first five-minute close above 24,760.', 'Good trade, though I exited a little early into the 24,850 supply zone. Respect the level next time.', ['Breakout']],
  [17, 'USOIL', 'short', 'Reversal', 'New York', 'M15', 61.85, 0.55, 2.0, -1, 100, false, 2, 'Revenge', 'I tried to catch the top after a red candle because I had just missed the earlier drop.', 'Revenge trade. No level, no plan, full stop. Stand up and walk away after a missed move.', ['Off-plan', 'Revenge']],
  [18, 'XAUUSD', 'long', 'Liquidity Sweep', 'London', 'M5', 3336.4, 7.2, 2.8, 2.6, 130, true, 5, 'Focused', 'Asian low swept at the London open and reclaimed in two candles. I bought the break of the reclaim high.', 'Strong read and strong execution. The retest held and I trailed below each M5 higher low.', ['A+ setup', 'Liquidity']],
  [19, 'AUDUSD', 'short', 'Range', 'Asia', 'M15', 0.6512, 0.0024, 1.4, -1, 80, true, 2, 'Bored', 'Range high touch in a quiet Asian session. Small size because conviction was low.', 'Low conviction, low quality. The range was too narrow for the spread. Skip this symbol in Asia.', ['Range']],
  [20, 'BTCUSD', 'short', 'Reversal', 'Asia', 'M15', 93180, 980, 2.0, -1, 100, false, 2, 'FOMO', 'I shorted because the candle looked too big and I did not want to miss a pullback.', 'Off-plan countertrend trade. I was fighting the Higher Time Frame trend. Delete this from my behaviour.', ['Off-plan', 'FOMO']],
  [21, 'GBPJPY', 'long', 'Pullback', 'London', 'M15', 197.86, 0.72, 2.2, 1.7, 100, true, 4, 'Calm', 'H1 bullish structure, London retest of 197.80 support. Entered on the bullish close.', 'Took 1.7R as price approached the Asian high. Clean trade, no interference.', ['Trend', 'Patience']],
  [22, 'EURUSD', 'long', 'Breakout', 'London/NY Overlap', 'M15', 1.0895, 0.0027, 2.4, 2.1, 110, true, 4, 'Focused', 'New York data pushed price through 1.0890 and the retest held above the level.', 'Good patience on the retest. Full target hit at 1.0952. The breakout playbook is paying.', ['Breakout', 'A+ setup']],
];

const OPEN = [
  [0, 'XAUUSD', 'long', 'Breakout', 'London', 'M15', 3362.4, 8.6, 2.6, 125, 4, 'Focused', 'Gold reclaimed the London high after a shallow retest. I am long above the breakout level with risk under the session low.', ['Breakout', 'Open risk']],
  [1, 'BTCUSD', 'long', 'Pullback', 'New York', 'H1', 94100, 1350, 2.4, 150, 3, 'Calm', 'Higher-time-frame trend is up. Price pulled into the 94,000 demand shelf and printed a higher low on H1.', ['Trend', 'Open risk']],
];

function buildClosed(row, index) {
  const [daysAgo, pair, direction, setup, session, timeframe, entry, stopDistance, targetRR, r, risk, followedPlan, confidence, mood, thesis, review, tags] = row;
  const dec = DECIMALS[pair] ?? 2;
  const sign = direction === 'long' ? 1 : -1;
  const date = isoDaysAgo(daysAgo);
  const stop = round(entry - sign * stopDistance, dec);
  const target = round(entry + sign * targetRR * stopDistance, dec);
  const exit = round(entry + sign * r * stopDistance, dec);
  const pnl = Number((r * risk).toFixed(2));
  return {
    id: `demo-${String(index + 1).padStart(2, '0')}`,
    pair,
    direction,
    status: 'closed',
    date,
    entry,
    stop,
    target,
    exit,
    risk,
    pnl,
    setup,
    timeframe,
    session,
    confidence,
    mood,
    followedPlan,
    thesis,
    review,
    tags,
    screenshots: [],
    sample: true,
    createdAt: `${date}T12:00:00.000Z`,
    updatedAt: `${date}T12:00:00.000Z`,
  };
}

function buildOpen(row, index) {
  const [daysAgo, pair, direction, setup, session, timeframe, entry, stopDistance, targetRR, risk, confidence, mood, thesis, tags] = row;
  const dec = DECIMALS[pair] ?? 2;
  const sign = direction === 'long' ? 1 : -1;
  const date = isoDaysAgo(daysAgo);
  return {
    id: `demo-open-${String(index + 1).padStart(2, '0')}`,
    pair,
    direction,
    status: 'open',
    date,
    entry: round(entry, dec),
    stop: round(entry - sign * stopDistance, dec),
    target: round(entry + sign * targetRR * stopDistance, dec),
    exit: null,
    risk,
    pnl: null,
    setup,
    timeframe,
    session,
    confidence,
    mood,
    followedPlan: true,
    thesis,
    review: '',
    tags,
    screenshots: [],
    sample: true,
    createdAt: `${date}T12:00:00.000Z`,
    updatedAt: `${date}T12:00:00.000Z`,
  };
}

export function makeDemoTrades() {
  const stamp = randomUUID().slice(0, 6);
  const closed = CLOSED.map((row, i) => {
    const trade = buildClosed(row, i);
    return { ...trade, id: `demo-${stamp}-c${i + 1}`, sample: true };
  });
  const open = OPEN.map((row, i) => {
    const trade = buildOpen(row, i);
    return { ...trade, id: `demo-${stamp}-o${i + 1}`, sample: true };
  });
  return [...closed, ...open];
}
