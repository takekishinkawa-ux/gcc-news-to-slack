'use strict';

const RSSParser = require('rss-parser');
const cheerio = require('cheerio');

const rssParser = new RSSParser({
  timeout: 10000,
  headers: {
    'User-Agent': 'gcc-news-to-slack/1.0 (news aggregator bot)',
  },
});

// News source definitions
const SOURCES = [
  {
    name: 'Gulf News',
    type: 'rss',
    url: 'https://gulfnews.com/rss/world',
    fallbackUrl: 'https://gulfnews.com/rss',
    emoji: ':newspaper:',
  },
  {
    name: 'Reuters Middle East',
    type: 'rss',
    url: 'https://feeds.reuters.com/Reuters/worldNews',
    fallbackUrl: 'https://feeds.reuters.com/reuters/MENANews',
    emoji: ':globe_with_meridians:',
  },
  {
    name: 'Economy Middle East',
    type: 'html',
    url: 'https://economymiddleeast.com/',
    emoji: ':chart_with_upwards_trend:',
    selector: {
      articles: 'article, .post, .entry',
      title: 'h2 a, h3 a, .entry-title a',
      link: 'h2 a, h3 a, .entry-title a',
      date: 'time, .entry-date, .published',
    },
  },
];

/**
 * Fetch articles from an RSS feed URL with optional fallback.
 * @param {object} source - source definition
 * @param {number} limit - max articles to return
 * @returns {Promise<Array>} raw articles
 */
async function fetchRSS(source, limit) {
  let feed;
  try {
    feed = await rssParser.parseURL(source.url);
  } catch (primaryErr) {
    if (!source.fallbackUrl) throw primaryErr;
    console.warn(`[fetcher] Primary RSS failed for ${source.name}: ${primaryErr.message}. Trying fallback.`);
    feed = await rssParser.parseURL(source.fallbackUrl);
  }

  return (feed.items || []).slice(0, limit).map((item) => ({
    source: source.name,
    emoji: source.emoji,
    title: (item.title || '').trim(),
    link: item.link || item.guid || '',
    pubDate: item.pubDate || item.isoDate || null,
    summary: (item.contentSnippet || item.content || '').replace(/\s+/g, ' ').trim(),
  }));
}

/**
 * Fetch articles by scraping HTML for sites without RSS.
 * @param {object} source - source definition
 * @param {number} limit - max articles to return
 * @returns {Promise<Array>} raw articles
 */
async function fetchHTML(source, limit) {
  const response = await fetch(source.url, {
    headers: { 'User-Agent': 'gcc-news-to-slack/1.0 (news aggregator bot)' },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${source.url}`);
  }

  const html = await response.text();
  const $ = cheerio.load(html);
  const sel = source.selector;
  const articles = [];

  $(sel.articles).each((_i, el) => {
    if (articles.length >= limit) return false;
    const titleEl = $(el).find(sel.title).first();
    const title = titleEl.text().trim();
    const href = titleEl.attr('href') || '';
    const link = href.startsWith('http') ? href : new URL(href, source.url).toString();
    const pubDate = $(el).find(sel.date).first().attr('datetime')
      || $(el).find(sel.date).first().text().trim()
      || null;

    if (title && link) {
      articles.push({
        source: source.name,
        emoji: source.emoji,
        title,
        link,
        pubDate,
        summary: '',
      });
    }
  });

  return articles;
}

/**
 * Fetch news from all configured sources.
 * @param {number} limit - articles per source
 * @returns {Promise<Array>} all articles across all sources
 */
async function fetchAllSources(limit = 5) {
  const results = await Promise.allSettled(
    SOURCES.map((source) => {
      if (source.type === 'rss') return fetchRSS(source, limit);
      return fetchHTML(source, limit);
    })
  );

  const allArticles = [];
  results.forEach((result, i) => {
    const source = SOURCES[i];
    if (result.status === 'fulfilled') {
      console.log(`[fetcher] ${source.name}: fetched ${result.value.length} articles`);
      allArticles.push({ source: source.name, emoji: source.emoji, articles: result.value });
    } else {
      console.error(`[fetcher] ${source.name}: FAILED — ${result.reason.message}`);
      allArticles.push({ source: source.name, emoji: source.emoji, articles: [], error: result.reason.message });
    }
  });

  return allArticles;
}

module.exports = { fetchAllSources };
