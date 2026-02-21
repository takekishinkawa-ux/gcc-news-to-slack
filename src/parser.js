'use strict';

const fs = require('fs');
const path = require('path');

const SEEN_ITEMS_PATH = path.join(process.cwd(), 'seen_items.json');
const MAX_SEEN_ITEMS = 500; // Limit stored IDs to avoid unbounded growth

/**
 * Load seen item IDs from disk.
 * @returns {Set<string>}
 */
function loadSeenItems() {
  try {
    const raw = fs.readFileSync(SEEN_ITEMS_PATH, 'utf8');
    const arr = JSON.parse(raw);
    return new Set(arr);
  } catch {
    return new Set();
  }
}

/**
 * Save seen item IDs to disk.
 * @param {Set<string>} seenSet
 */
function saveSeenItems(seenSet) {
  const arr = [...seenSet].slice(-MAX_SEEN_ITEMS);
  fs.writeFileSync(SEEN_ITEMS_PATH, JSON.stringify(arr), 'utf8');
}

/**
 * Derive a stable unique ID for an article.
 * @param {object} article
 * @returns {string}
 */
function articleId(article) {
  return article.link || `${article.source}:${article.title}`;
}

/**
 * Normalize a date value into a JS Date (or null).
 * @param {string|null} value
 * @returns {Date|null}
 */
function parseDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Filter out already-seen articles and normalize fields.
 * Also records newly-seen IDs to disk.
 *
 * @param {Array} sourceGroups - array of { source, emoji, articles, error? }
 * @param {object} options
 * @param {boolean} [options.dedup=true] - skip articles already seen
 * @returns {Array} filtered source groups with normalized articles
 */
function parseAndDedup(sourceGroups, { dedup = true } = {}) {
  const seenItems = dedup ? loadSeenItems() : new Set();
  const newIds = [];

  const parsed = sourceGroups.map(({ source, emoji, articles, error }) => {
    const normalized = articles
      .map((article) => ({
        ...article,
        id: articleId(article),
        pubDate: parseDate(article.pubDate),
        summary: (article.summary || '').substring(0, 200),
      }))
      .filter((article) => {
        if (!dedup) return true;
        if (seenItems.has(article.id)) return false;
        newIds.push(article.id);
        seenItems.add(article.id);
        return true;
      });

    return { source, emoji, articles: normalized, error };
  });

  if (dedup && newIds.length > 0) {
    saveSeenItems(seenItems);
    console.log(`[parser] Recorded ${newIds.length} new article IDs`);
  }

  return parsed;
}

module.exports = { parseAndDedup };
