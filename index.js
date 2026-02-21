'use strict';

const path = require('path');

// Load .env file if present (development convenience)
try {
  require('fs').readFileSync(path.join(__dirname, '.env'), 'utf8')
    .split('\n')
    .forEach((line) => {
      const [key, ...rest] = line.split('=');
      if (key && !key.startsWith('#') && rest.length) {
        process.env[key.trim()] = rest.join('=').trim();
      }
    });
} catch {
  // No .env file — rely on environment variables from the host
}

// ── Validate required environment variables ──────────────────────────────────
const SLACK_WEBHOOK_URL = process.env.SLACK_WEBHOOK_URL;
if (!SLACK_WEBHOOK_URL || !SLACK_WEBHOOK_URL.startsWith('https://hooks.slack.com/')) {
  console.error(
    '[startup] ERROR: SLACK_WEBHOOK_URL is not set or invalid.\n' +
    '  Set it to your Slack Incoming Webhook URL, e.g.:\n' +
    '  SLACK_WEBHOOK_URL=https://hooks.slack.com/services/XXX/YYY/ZZZ'
  );
  process.exit(1);
}

const ARTICLES_PER_SOURCE = Math.max(1, parseInt(process.env.ARTICLES_PER_SOURCE || '5', 10));
const CRON_SCHEDULE = process.env.CRON_SCHEDULE || '0 5 * * *'; // 09:00 Dubai time (UTC+4)

const cron = require('node-cron');
const { fetchAllSources } = require('./src/fetcher');
const { parseAndDedup } = require('./src/parser');
const { buildDigestPayload } = require('./src/formatter');
const { sendToSlack } = require('./src/sender');

/**
 * Main digest run: fetch → parse/dedup → format → send.
 */
async function runDigest() {
  console.log(`[digest] Starting news digest run at ${new Date().toISOString()}`);

  const rawGroups = await fetchAllSources(ARTICLES_PER_SOURCE);
  const parsedGroups = parseAndDedup(rawGroups);
  const payload = buildDigestPayload(parsedGroups);

  const totalNew = parsedGroups.reduce((sum, g) => sum + g.articles.length, 0);
  console.log(`[digest] Total new articles: ${totalNew}`);

  await sendToSlack(SLACK_WEBHOOK_URL, payload);
  console.log('[digest] Done.');
}

// ── Entry point ───────────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const runNow = args.includes('--now') || args.includes('-n');

if (runNow) {
  // One-shot manual execution
  console.log('[startup] Running digest immediately (--now flag)');
  runDigest().catch((err) => {
    console.error('[digest] Fatal error:', err.message);
    process.exit(1);
  });
} else {
  // Scheduled mode
  if (!cron.validate(CRON_SCHEDULE)) {
    console.error(`[startup] ERROR: Invalid CRON_SCHEDULE: "${CRON_SCHEDULE}"`);
    process.exit(1);
  }

  console.log(`[startup] Scheduler started. Cron: "${CRON_SCHEDULE}" (server time)`);
  console.log(`[startup] Articles per source: ${ARTICLES_PER_SOURCE}`);
  console.log('[startup] Tip: run with --now to execute immediately');

  cron.schedule(CRON_SCHEDULE, () => {
    runDigest().catch((err) => {
      console.error('[digest] Error during scheduled run:', err.message);
    });
  });
}
