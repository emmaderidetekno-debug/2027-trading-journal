export const APP_NAME = "ST. DERRICK'S FX";
export const APP_TAGLINE = "The Trader's Ledger";

export const PAIRS = [
  { symbol: 'XAUUSD', name: 'Gold', type: 'Metal', decimals: 2 },
  { symbol: 'EURUSD', name: 'Euro / US Dollar', type: 'Forex', decimals: 5 },
  { symbol: 'GBPUSD', name: 'British Pound / US Dollar', type: 'Forex', decimals: 5 },
  { symbol: 'BTCUSD', name: 'Bitcoin', type: 'Crypto', decimals: 2 },
  { symbol: 'USDJPY', name: 'US Dollar / Japanese Yen', type: 'Forex', decimals: 3 },
  { symbol: 'NAS100', name: 'Nasdaq 100', type: 'Index', decimals: 2 },
  { symbol: 'US30', name: 'Dow Jones 30', type: 'Index', decimals: 1 },
  { symbol: 'GBPJPY', name: 'British Pound / Japanese Yen', type: 'Forex', decimals: 3 },
  { symbol: 'XAGUSD', name: 'Silver', type: 'Metal', decimals: 3 },
  { symbol: 'ETHUSD', name: 'Ethereum', type: 'Crypto', decimals: 2 },
  { symbol: 'AUDUSD', name: 'Australian Dollar / US Dollar', type: 'Forex', decimals: 5 },
  { symbol: 'NZDUSD', name: 'New Zealand Dollar / US Dollar', type: 'Forex', decimals: 5 },
  { symbol: 'USDCAD', name: 'US Dollar / Canadian Dollar', type: 'Forex', decimals: 5 },
  { symbol: 'USDCHF', name: 'US Dollar / Swiss Franc', type: 'Forex', decimals: 5 },
  { symbol: 'EURJPY', name: 'Euro / Japanese Yen', type: 'Forex', decimals: 3 },
  { symbol: 'USOIL', name: 'Crude Oil (WTI)', type: 'Energy', decimals: 2 },
  { symbol: 'SPX500', name: 'S&P 500', type: 'Index', decimals: 2 },
  { symbol: 'SOLUSD', name: 'Solana', type: 'Crypto', decimals: 2 },
];

export const PAIR_MAP = Object.fromEntries(PAIRS.map((p) => [p.symbol, p]));

export const SETUPS = [
  'Breakout',
  'Pullback',
  'Liquidity Sweep',
  'Supply & Demand',
  'Trend Continuation',
  'Reversal',
  'Range',
  'News Play',
  'Other',
];

export const TIMEFRAMES = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D1', 'W1'];

export const SESSION_OPTIONS = ['Asia', 'London', 'London/NY Overlap', 'New York', 'Sydney', 'Other'];

export const MOODS = ['Focused', 'Calm', 'Confident', 'Anxious', 'FOMO', 'Revenge', 'Bored'];

export const CURRENCIES = [
  { code: 'USD', label: 'USD — US Dollar' },
  { code: 'EUR', label: 'EUR — Euro' },
  { code: 'GBP', label: 'GBP — British Pound' },
  { code: 'KES', label: 'KES — Kenyan Shilling' },
  { code: 'ZAR', label: 'ZAR — South African Rand' },
  { code: 'NGN', label: 'NGN — Nigerian Naira' },
  { code: 'GHS', label: 'GHS — Ghanaian Cedi' },
  { code: 'INR', label: 'INR — Indian Rupee' },
  { code: 'AED', label: 'AED — UAE Dirham' },
  { code: 'CAD', label: 'CAD — Canadian Dollar' },
  { code: 'AUD', label: 'AUD — Australian Dollar' },
  { code: 'JPY', label: 'JPY — Japanese Yen' },
  { code: 'CHF', label: 'CHF — Swiss Franc' },
  { code: 'SGD', label: 'SGD — Singapore Dollar' },
];

export const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', shortLabel: 'Home', caption: 'The big picture' },
  { id: 'journal', label: 'Trade Journal', shortLabel: 'Journal', caption: 'Every entry, kept' },
  { id: 'edge', label: 'Edge Analytics', shortLabel: 'Edge', caption: 'Patterns that pay' },
  { id: 'risk', label: 'Risk Desk', shortLabel: 'Risk', caption: 'Protect the capital' },
  { id: 'members', label: 'Members & Payments', shortLabel: 'Members', caption: 'Accounts and KES 50 plans', ownerOnly: true },
];

/*
 * Market sessions are shown with each city's own clock.
 * Hours are local open/close windows, Monday to Friday. They are a guide, not a broker calendar.
 */
export const MARKET_SESSIONS = [
  { name: 'Sydney', city: 'Sydney', timeZone: 'Australia/Sydney', open: 7 * 60, close: 16 * 60 },
  { name: 'Tokyo', city: 'Tokyo', timeZone: 'Asia/Tokyo', open: 9 * 60, close: 15 * 60 },
  { name: 'London', city: 'London', timeZone: 'Europe/London', open: 8 * 60, close: 16 * 60 },
  { name: 'New York', city: 'New York', timeZone: 'America/New_York', open: 8 * 60, close: 17 * 60 },
];

/*
 * Position-size calculator profiles.
 * riskPerLot = stop distance × contract size × conversion to USD.
 * These are common CFD / crypto contract sizes. Brokers can differ, so the desk shows a reminder.
 */
export const CALC_INSTRUMENTS = [
  { symbol: 'XAUUSD', label: 'Gold', kind: 'usdPerPrice', contractSize: 100, unit: 'oz', step: 0.01 },
  { symbol: 'XAGUSD', label: 'Silver', kind: 'usdPerPrice', contractSize: 5000, unit: 'oz', step: 0.01 },
  { symbol: 'EURUSD', label: 'Euro / US Dollar', kind: 'usdPerPrice', contractSize: 100000, unit: 'units', step: 0.01 },
  { symbol: 'GBPUSD', label: 'British Pound / US Dollar', kind: 'usdPerPrice', contractSize: 100000, unit: 'units', step: 0.01 },
  { symbol: 'AUDUSD', label: 'Australian Dollar / US Dollar', kind: 'usdPerPrice', contractSize: 100000, unit: 'units', step: 0.01 },
  { symbol: 'NZDUSD', label: 'New Zealand Dollar / US Dollar', kind: 'usdPerPrice', contractSize: 100000, unit: 'units', step: 0.01 },
  { symbol: 'USDJPY', label: 'US Dollar / Japanese Yen', kind: 'usdQuote', contractSize: 100000, unit: 'USD', step: 0.01 },
  { symbol: 'USDCHF', label: 'US Dollar / Swiss Franc', kind: 'usdQuote', contractSize: 100000, unit: 'USD', step: 0.01 },
  { symbol: 'USDCAD', label: 'US Dollar / Canadian Dollar', kind: 'usdQuote', contractSize: 100000, unit: 'USD', step: 0.01 },
  { symbol: 'BTCUSD', label: 'Bitcoin', kind: 'usdPerPrice', contractSize: 1, unit: 'BTC', step: 0.01 },
  { symbol: 'ETHUSD', label: 'Ethereum', kind: 'usdPerPrice', contractSize: 1, unit: 'ETH', step: 0.01 },
];

export const CHECKLIST_ITEMS = [
  { id: 'bias', text: 'Higher-time-frame bias is clear', hint: 'I know which side of the market I want to trade.' },
  { id: 'level', text: 'Price is at a marked level', hint: 'Not in the middle of nowhere, not chasing.' },
  { id: 'setup', text: 'This matches a playbook setup', hint: 'I can name the setup and where it fails.' },
  { id: 'risk', text: 'Stop and position size are set', hint: 'My loss is known before I click buy or sell.' },
  { id: 'news', text: 'No high-impact news in the next 30 minutes', hint: 'I checked the economic calendar.' },
  { id: 'emotion', text: 'I am calm, rested and free of revenge', hint: 'I am trading the plan, not a feeling.' },
];

export const QUOTES = [
  'The market pays for patience, not for presence.',
  'A small loss is the cost of doing business. A big loss is a decision.',
  'Your journal is the mirror your equity curve holds up to you.',
  'Process first. The P&L is a lagging indicator.',
  'No setup, no trade. That is also a position.',
  'Protect the downside, and the upside takes care of itself.',
];
