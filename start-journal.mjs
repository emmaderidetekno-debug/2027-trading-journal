#!/usr/bin/env node
/*
 * One-command launcher for ST. DERRICK'S FX.
 * Starts the local journal server (if it is not already running),
 * opens the local page, and makes sure the private Tailscale phone link is on.
 */
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.JOURNAL_PORT) || 4780;
const LOCAL = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const TAILSCALE_CANDIDATES = [
  'C:\\Program Files\\Tailscale\\tailscale.exe',
  'C:\\Program Files (x86)\\Tailscale\\tailscale.exe',
  'tailscale',
];

let serverChild = null;
let tailscaleExe = process.env.TAILSCALE_EXE || null;
let shuttingDown = false;

function checkHealth() {
  return new Promise((resolve) => {
    const req = http.get(`${LOCAL}/api/health`, { timeout: 1500 }, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          resolve(JSON.parse(body).app === "ST. DERRICK'S FX");
        } catch {
          resolve(false);
        }
      });
    });
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
    req.on('error', () => resolve(false));
  });
}

function readAccessCode() {
  try {
    const text = fs.readFileSync(path.join(ROOT, 'data', 'ACCESS-CODE.txt'), 'utf8');
    const match = text.match(/^[A-Z0-9_-]{6,64}$/m);
    return match ? match[0] : null;
  } catch {
    return null;
  }
}

function rule() {
  console.log('  ' + '─'.repeat(60));
}

function printBanner(phoneUrl) {
  const code = readAccessCode();
  console.log('');
  rule();
  console.log("   ST. DERRICK'S FX — The Trader's Ledger is open");
  rule();
  console.log(`   On this computer :  ${LOCAL}`);
  if (phoneUrl) {
    console.log(`   On your phone    :  ${phoneUrl}`);
    console.log('                       (same address every time; Tailscale app required)');
    console.log('                       (works on mobile data or another Wi-Fi)');
  } else {
    console.log('   On your phone    :  not ready yet (see message above)');
  }
  console.log(`   Access code      :  ${code || 'see data/ACCESS-CODE.txt'}`);
  console.log('');
  if (serverChild) {
    console.log('   Keep this window open while you use the journal.');
    console.log('   Press Ctrl+C here to stop the local server.');
  } else {
    console.log('   The journal server was already running. You can close this window.');
  }
  rule();
  console.log('');
}

function openBrowser() {
  if (process.env.JOURNAL_NO_OPEN === '1') return;
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', LOCAL], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [LOCAL], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [LOCAL], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    // Opening the browser is a convenience. The links above still work.
  }
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  try {
    if (serverChild && !serverChild.killed) serverChild.kill();
  } catch {
    // Ignore cleanup errors.
  }
  setTimeout(() => process.exit(code), 250);
}

async function startServer() {
  if (await checkHealth()) {
    console.log('  The journal server is already running.');
    return true;
  }

  serverChild = spawn(process.execPath, [path.join(ROOT, 'server', 'index.js')], {
    cwd: ROOT,
    env: { ...process.env, JOURNAL_PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  serverChild.stderr.on('data', (chunk) => process.stderr.write(chunk));
  serverChild.on('exit', (code) => {
    if (!shuttingDown && code) {
      console.error('  The journal server stopped unexpectedly. Close any other program using port ' + PORT + ' and try again.');
      shutdown(1);
    }
  });

  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (await checkHealth()) return true;
    if (serverChild.exitCode !== null) return false;
    await sleep(300);
  }
  return false;
}

async function runTailscale(args, timeout = 20000) {
  const candidates = [tailscaleExe, ...TAILSCALE_CANDIDATES].filter((item, index, all) => item && all.indexOf(item) === index);

  for (const exe of candidates) {
    try {
      const { stdout, stderr } = await execFileAsync(exe, args, {
        timeout,
        windowsHide: true,
        maxBuffer: 2 * 1024 * 1024,
      });
      tailscaleExe = exe;
      return { ok: true, output: `${stdout}\n${stderr}`.trim(), missing: false };
    } catch (err) {
      if (err.code === 'ENOENT') continue;
      tailscaleExe = exe;
      const output = `${err.stdout || ''}\n${err.stderr || ''}`.trim() || err.message;
      return { ok: false, output, missing: false, timedOut: err.killed === true };
    }
  }

  return { ok: false, output: 'Tailscale is not installed on this computer.', missing: true };
}

function firstLink(text) {
  const match = String(text).match(/https:\/\/login\.tailscale\.com\/\S+/);
  return match ? match[0] : null;
}

async function startPhoneLink() {
  console.log('  Checking your private Tailscale phone link...');

  const status = await runTailscale(['status', '--json']);
  if (status.missing) {
    console.log('  Tailscale is not installed. Install it from https://tailscale.com/download, then run this launcher again.');
    return null;
  }
  if (!status.ok) {
    console.log('  Could not read Tailscale status. Open the Tailscale app and check that it is connected.');
    return null;
  }

  let parsed;
  try {
    parsed = JSON.parse(status.output);
  } catch {
    console.log('  Could not read Tailscale status. Open the Tailscale app and check that it is connected.');
    return null;
  }

  if (parsed.BackendState !== 'Running' || !parsed.Self?.DNSName) {
    const link = firstLink(status.output);
    console.log('  Tailscale is not connected on this computer. Open Tailscale and sign in.');
    if (link) console.log('  Sign-in link: ' + link);
    return null;
  }

  const serve = await runTailscale(['serve', '--bg', `http://127.0.0.1:${PORT}`]);
  if (!serve.ok) {
    console.log('  Could not turn on the private phone link.');
    if (/not enabled|To enable/i.test(serve.output)) {
      const link = firstLink(serve.output);
      console.log('  Allow HTTPS sharing in Tailscale once, then run this launcher again.');
      if (link) console.log('  Permission link: ' + link);
    } else {
      console.log('  Open the Tailscale app and check that it is connected, then try again.');
      const detail = serve.output.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').trim().split('\n').pop();
      if (detail) console.log('  Tailscale message: ' + detail);
    }
    return null;
  }

  return `https://${parsed.Self.DNSName.replace(/\.$/, '')}/`;
}

async function main() {
  console.log('');
  console.log("  ST. DERRICK'S FX — starting your journal...");
  console.log('');

  const up = await startServer();
  if (!up) {
    console.error(`  Could not start the journal server on port ${PORT}.`);
    console.error('  Make sure nothing else is using that port, then run start-journal.cmd again.');
    shutdown(1);
    return;
  }

  openBrowser();
  const phoneUrl = await startPhoneLink();
  printBanner(phoneUrl);

  // Keep the launcher alive only when it owns the server process.
  if (serverChild) {
    setInterval(() => {}, 60 * 60 * 1000);
  } else {
    shutdown(0);
  }
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
process.on('SIGHUP', () => shutdown(0));

if (process.argv.includes('--phone-link')) {
  const url = await startPhoneLink();
  if (url) {
    console.log(`\n  Stable phone link: ${url}\n`);
  } else {
    process.exitCode = 1;
  }
} else {
  main();
}
