# ST. DERRICK'S FX — The Trader's Ledger

A private trading journal that runs on your computer. It records trades, setup screenshots, prices, notes and the lesson. It turns them into an equity curve, a performance dashboard and a playbook you can learn from.

## Open the journal

| Where | Address |
| --- | --- |
| This computer | http://127.0.0.1:4780 |
| Your phone | https://derrick-journal.tail103b4c.ts.net/ |

The phone address stays the same after a restart. It is private to your Tailscale network.

**What your phone needs:** the free **Tailscale** app from the App Store or Google Play. Open it, sign in with the same Tailscale account that this computer uses, and turn the connection on. Then open the phone address in your phone browser and bookmark it.

The access code is in `data/ACCESS-CODE.txt`. Letters are not case sensitive. On the sign-in screen, type the code and press **Open the ledger**.

The journal opens with 25 sample trades so every chart has something to show. Click **Clear sample trades** on the dashboard, Journal or Edge page before you start logging your own trades. You can load the sample tape again later from an empty journal.

## If the page will not open

On this computer, double-click **`start-journal.cmd`** in this folder. It starts the server, opens this computer's browser, checks the Tailscale phone link and prints the links and access code in the black window. Keep that window open while you use the journal. Press `Ctrl+C` in it to stop the local server.

On your phone, check these three things:

1. The Tailscale app is open and connected.
2. The computer is on and the journal launcher window is open.
3. The phone is signed in to the same Tailscale account as the computer.

Terminal alternative, from this folder:

```bash
npm start            # local server only: http://127.0.0.1:4780
npm run phone-link   # turn on the private Tailscale link for port 4780
```

## Host the journal online (Render, free plan)

The online journal has member accounts and a paid storage plan:

- **Members** create an account with a username and password. Each member sees only their own trades.
- **First trade is free.** To add more trades and screenshots, a member pays **KES 50** by M-Pesa and sends the M-Pesa code. One payment covers 30 days.
- **The owner (you)** signs in with the master access code (no fee). The owner has a private journal, sample-trade tools, and the **Members & Payments** page to approve payments and set the M-Pesa number.

### Files needed for Render

- `render.yaml` — Blueprint for the free web service.
- `.node-version` — Node.js 22.16.0 (Vite 8 needs Node 22.12 or newer).
- `server/store.js` — cloud storage. When `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set, trades, sign-in record and screenshots are kept in Upstash Redis instead of the local disk. Without those variables the journal uses `data/` and `uploads/` as before.

### Environment variables on Render

| Variable | What it does |
| --- | --- |
| `JOURNAL_ACCESS_CODE` | The owner's master access code for a new server. Use 6–64 letters, numbers or dashes. After first boot the code can be changed in Risk Desk → Access code. |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST endpoint (cloud storage). |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis token (cloud storage). |

Render's free plan erases local files each time the site sleeps (15 minutes without visits) or restarts, so set the Upstash variables. The free Upstash plan allows 250 MB and 500K commands a month, and archives a database after about 30 days without requests.

### Deploy steps

1. Create an empty private GitHub repo named `2027-trading-journal`. Do not add a README.
2. In this folder run:
   ```bash
   git remote add origin https://github.com/YOUR-NAME/2027-trading-journal.git
   git push -u origin main
   ```
3. In Render: **New → Web Service**, pick the repo, plan **Free**, runtime **Node**.
   - Build command: `npm ci --include=dev && npm run build`
   - Start command: `npm start`
   - Health check path: `/api/health`
4. Add the three environment variables above, then **Deploy**.
5. Open the site link, click **Owner master sign in**, enter your code, then open **Members & Payments** and set your M-Pesa number, name, price (KES 50) and days (30).

To copy this computer's journal and screenshots into cloud storage (optional, run once):

```bash
UPSTASH_REDIS_REST_URL=... UPSTASH_REDIS_REST_TOKEN=... npm run seed-cloud
```

## What is inside

- **Overview** — net P&L, return, win rate, profit factor, expectancy, max drawdown, equity curve, cumulative R, live open positions, P&L by instrument, discipline score, monthly consistency calendar, session rhythm and a market-session clock.
- **Trade Journal** — every record with its screenshots. Filter by status, instrument, setup, outcome or period; search pair, setup, tag or note. Tap a record to open the full story, prices and review.
- **Record a trade** — pair (18 common instruments plus a custom symbol), long/short, open/closed, entry, stop, target, exit, risk, profit/loss, date, setup, timeframe, session, mood, conviction, plan adherence, tags, two notes, and up to 4 screenshots. The form shows planned R:R and realised R as you type and warns when risk is above your guard.
- **Edge Analytics** — automatic observations about what pays, your strongest session and your biggest leak; playbook P&L, long vs short, weekday P&L, session performance, R-multiple distribution and conviction vs outcome.
- **Risk Desk** — Risk Architect position sizer with planned R:R, reward and break-even win rate; a daily pre-trade ritual; journal settings; access-code change and lock screen; and your trader's code.
- **Members & Payments (owner only)** — member accounts, pending M-Pesa payments with approve or reject, one-click "Mark paid" for 30 days, and the M-Pesa number, name and price that members see.
- **Screenshots** — images are resized on the device before upload (max 1600px, WebP). They are stored in `uploads/` (or cloud storage) and are only served to a signed-in session.

## Must-knows

- **Your data lives on this computer.** Trades and settings are in `data/journal.json`. Screenshots are in `uploads/`. Copy both to back up the journal. The access-code hash is in `data/auth.json`; the readable code is in `data/ACCESS-CODE.txt`.
- **The phone link is a Tailscale Serve address.** Only devices signed in to your Tailscale account can open it. Traffic goes between your devices through Tailscale's private network; nothing is stored in the cloud. The address is stable, but the computer must be on, Tailscale must be connected, and the journal server must be running. The computer name appears in public certificate records; the journal itself is not public. Do not share your Tailscale account or access code.
- **The free Tailscale plan is for personal use.** It allows up to 6 users and 100 devices in one network. Only install the app on devices you own.
- **Do not open port 4780 on your router.** The server only listens on `127.0.0.1`; Tailscale is the only outside door. This is safer on shared Wi-Fi.
- **There is one user and one access code.** Eight wrong codes from the same IP lock sign-in for 10 minutes.
- **Change the access code** in Risk Desk → Access code. Other devices are signed out; the computer you change it on stays signed in. Use at least 6 letters, numbers or dashes.
- **You are not on a public demo.** The sample trades are marked in the ledger while they exist and can be removed with one click at any time. Removing them also removes screenshots attached to those sample trades.
- **Calculator assumptions:** Risk Architect sizes in USD using common contract sizes (XAUUSD 100 oz/lot, XAGUSD 5,000 oz/lot, forex 100,000 units/lot, BTC and ETH 1 coin/lot; USD-quote forex pairs are converted at the entry price). Lots are rounded down. Brokers differ, so confirm the contract specification before trading. The journal is not financial advice.
- **All P&L figures are yours.** The app does not connect to a broker. Enter the actual profit or loss and the amount risked; R = P&L ÷ risk. Display currency changes labels only; it does not convert past amounts.

## Useful commands

```bash
npm run build          # rebuild the frontend after editing files in src/
npm start              # start the local server on port 4780
npm run phone-link     # turn on the private Tailscale link for port 4780
node server/auth.js reset   # create a new access code and sign out every device
```

If port 4780 is busy, set `JOURNAL_PORT` before starting the server. The launcher reads the same variable and points Tailscale at that port.

## If Tailscale asks for sign-in again

Run this in a terminal, open the printed link, and approve the computer:

```bash
"C:\Program Files\Tailscale\tailscale.exe" up
```

To stop the phone link completely, run:

```bash
"C:\Program Files\Tailscale\tailscale.exe" serve reset
```

## Project map

```
server/            Express API, auth, demo tape, JSON storage
src/               React frontend (pages, components, utilities, styles)
data/              Your trades, settings, auth hash, readable access code
uploads/           Your screenshots
start-journal.cmd  Double-click launcher for Windows
start-journal.mjs  Launcher logic: server + Tailscale phone link + links + browser
```
