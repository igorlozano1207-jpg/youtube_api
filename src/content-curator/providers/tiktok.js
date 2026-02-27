'use strict';
const { ApifyClient } = require('apify-client');
const { apify: apifyConfig, keywords } = require('../config');

const client = new ApifyClient({ token: apifyConfig.token });

function parseDateFilter(isBootstrap) {
  if (isBootstrap) return null;
  const now = new Date();
  const after = new Date(now);
  after.setDate(after.getDate() - 2);
  after.setHours(0, 0, 0, 0);
  return after;
}

async function collect(isBootstrap) {
  if (!apifyConfig.token) {
    console.warn('  ⚠️  TikTok: APIFY_TOKEN não configurada, pulando...');
    return [];
  }

  const dateFilter = parseDateFilter(isBootstrap);
  const results = [];

  for (const keyword of keywords) {
    try {
      const run = await client.actor('clockworks/free-tiktok-scraper').call({
        keywords: [keyword],
        resultsPerPage: apifyConfig.maxResults,
        shouldDownloadVideos: false,
      }, { memory: 256, timeout: 120 });

      const { items } = await client.dataset(run.defaultDatasetId).listItems();

      for (const item of items || []) {
        if (dateFilter && item.createTimeISO) {
          const created = new Date(item.createTimeISO);
          if (created < dateFilter) continue;
        }
        const videoId = String(item.id || item.videoId || '');
        if (!videoId) continue;
        results.push({
          platform: 'tiktok',
          video_id: videoId,
          title: (item.text || '').substring(0, 200),
          author: item.authorMeta?.name || item.author || '',
          views: item.playCount || 0,
          likes: item.diggCount || 0,
          url: item.webVideoUrl || `https://www.tiktok.com/@${item.authorMeta?.name}/video/${item.id}`,
          published_at: item.createTimeISO || null,
        });
      }
    } catch (err) {
      console.error(`  ⚠️  TikTok "${keyword}": ${err.message}`);
    }
  }

  return results;
}

module.exports = { collect };
