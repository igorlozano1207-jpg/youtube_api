'use strict';
const { ApifyClient } = require('apify-client');
const { apify: apifyConfig, keywords } = require('../config');

const client = new ApifyClient({ token: apifyConfig.token });

function keywordToHashtag(kw) {
  return kw.replace(/\s+/g, '');
}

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
    console.warn('  ⚠️  Instagram: APIFY_TOKEN não configurada, pulando...');
    return [];
  }

  const dateFilter = parseDateFilter(isBootstrap);
  const hashtags = [...new Set(keywords.map(keywordToHashtag))];
  const results = [];

  for (const hashtag of hashtags) {
    try {
      const run = await client.actor('apify/instagram-scraper').call({
        hashtags: [hashtag],
        resultsLimit: apifyConfig.maxResults,
        scrapeStories: false,
      }, { memory: 256, timeout: 120 });

      const { items } = await client.dataset(run.defaultDatasetId).listItems();

      for (const item of items || []) {
        if (item.type !== 'Video' && item.type !== 'Reel' && !item.isVideo) continue;

        if (dateFilter && item.timestamp) {
          const ts = new Date(item.timestamp);
          if (ts < dateFilter) continue;
        }

        const videoId = item.shortCode || item.id || '';
        if (!videoId) continue;

        results.push({
          platform: 'instagram',
          video_id: videoId,
          title: (item.caption || '').substring(0, 200),
          author: item.ownerUsername || item.owner?.username || '',
          views: item.videoViewCount || item.videoPlayCount || 0,
          likes: item.likesCount || item.likes || 0,
          url: item.url || `https://www.instagram.com/p/${item.shortCode}/`,
          published_at: item.timestamp || null,
        });
      }
    } catch (err) {
      console.error(`  ⚠️  Instagram "#${hashtag}": ${err.message}`);
    }
  }

  return results;
}

module.exports = { collect };
