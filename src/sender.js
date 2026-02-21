'use strict';

const MAX_RETRIES = 4;
const BASE_DELAY_MS = 2000;

/**
 * Sleep for the given number of milliseconds.
 * @param {number} ms
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * POST a payload to the Slack Incoming Webhook URL with exponential backoff.
 * @param {string} webhookUrl - Slack webhook URL
 * @param {object} payload - Slack message payload (Block Kit)
 * @returns {Promise<void>}
 */
async function sendToSlack(webhookUrl, payload) {
  // Slack limits blocks to 50 per message; trim if necessary
  if (payload.blocks && payload.blocks.length > 50) {
    console.warn(`[sender] Block count ${payload.blocks.length} exceeds Slack limit; truncating to 50`);
    payload = { ...payload, blocks: payload.blocks.slice(0, 50) };
  }

  let lastError;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });

      if (response.ok) {
        console.log('[sender] Message posted to Slack successfully');
        return;
      }

      const body = await response.text();

      // 4xx errors are not retryable (bad payload, invalid URL, revoked webhook, etc.)
      if (response.status >= 400 && response.status < 500) {
        throw new Error(`Slack returned ${response.status}: ${body} (not retrying)`);
      }

      lastError = new Error(`Slack returned ${response.status}: ${body}`);
    } catch (err) {
      if (err.message.includes('not retrying')) throw err;
      lastError = err;
    }

    if (attempt < MAX_RETRIES) {
      const delay = BASE_DELAY_MS * Math.pow(2, attempt - 1);
      console.warn(`[sender] Attempt ${attempt} failed: ${lastError.message}. Retrying in ${delay}ms…`);
      await sleep(delay);
    }
  }

  throw new Error(`[sender] Failed to post to Slack after ${MAX_RETRIES} attempts: ${lastError.message}`);
}

module.exports = { sendToSlack };
