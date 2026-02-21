'use strict';

/**
 * Format a Date as "February 21, 2026" in Dubai time (GST, UTC+4).
 * @param {Date} date
 * @returns {string}
 */
function formatDateDubai(date) {
  return date.toLocaleDateString('en-AE', {
    timeZone: 'Asia/Dubai',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Format a single article as a Slack Block Kit section with button.
 * @param {object} article
 * @returns {object} Slack block
 */
function articleBlock(article) {
  const dateStr = article.pubDate ? ` · ${formatDateDubai(article.pubDate)}` : '';
  const summaryText = article.summary ? `\n${article.summary}` : '';

  return {
    type: 'section',
    text: {
      type: 'mrkdwn',
      text: `*<${article.link}|${article.title}>*${dateStr}${summaryText}`,
    },
    accessory: {
      type: 'button',
      text: { type: 'plain_text', text: '記事を読む', emoji: true },
      url: article.link,
      action_id: `read_article_${Buffer.from(article.id || article.link).toString('base64').slice(0, 20)}`,
    },
  };
}

/**
 * Build the full Slack Block Kit payload for the daily digest.
 * @param {Array} sourceGroups - parsed/deduped source groups
 * @param {Date} [runDate=new Date()] - the date of this digest run
 * @returns {object} Slack message payload
 */
function buildDigestPayload(sourceGroups, runDate = new Date()) {
  const dateStr = formatDateDubai(runDate);
  const blocks = [];

  // Header
  blocks.push({
    type: 'header',
    text: {
      type: 'plain_text',
      text: `:newspaper: ドバイ・中東 ニュースキャッチアップ — ${dateStr}`,
      emoji: true,
    },
  });

  blocks.push({ type: 'divider' });

  let hasAnyArticles = false;

  for (const group of sourceGroups) {
    if (group.error && group.articles.length === 0) {
      // Show error notice for this source
      blocks.push({
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `${group.emoji} *${group.source}* — :warning: 取得に失敗しました: ${group.error}`,
        },
      });
      blocks.push({ type: 'divider' });
      continue;
    }

    if (group.articles.length === 0) {
      // No new articles (all seen or empty)
      blocks.push({
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `${group.emoji} *${group.source}* — 新しい記事はありません`,
        },
      });
      blocks.push({ type: 'divider' });
      continue;
    }

    hasAnyArticles = true;

    // Source header
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `${group.emoji} *${group.source}*`,
      },
    });

    // Article blocks
    for (const article of group.articles) {
      blocks.push(articleBlock(article));
    }

    blocks.push({ type: 'divider' });
  }

  // Footer
  blocks.push({
    type: 'context',
    elements: [
      {
        type: 'mrkdwn',
        text: `_gcc-news-to-slack によって自動投稿 · ${dateStr} (Dubai Time)_`,
      },
    ],
  });

  const text = hasAnyArticles
    ? `:newspaper: ドバイ・中東 ニュースキャッチアップ — ${dateStr}`
    : `:newspaper: ${dateStr} のニュースキャッチアップ: 新しい記事はありませんでした`;

  return { text, blocks };
}

module.exports = { buildDigestPayload };
