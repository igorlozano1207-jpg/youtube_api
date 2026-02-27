'use strict';
const axios = require('axios');
const { youtube: ytConfig, keywords } = require('../config');

const YT_SEARCH_API = 'https://www.googleapis.com/youtube/v3/search';
const YT_VIDEOS_API = 'https://www.googleapis.com/youtube/v3/videos';

function getDateWindow(isBootstrap) {
  if (isBootstrap) return {};
  const now = new Date();
  const after = new Date(now);
  after.setDate(after.getDate() - 2);
  after.setHours(0, 0, 0, 0);
  const before = new Date(now);
  before.setDate(before.getDate() + 1);
  before.setHours(0, 0, 0, 0);
  return {
    publishedAfter: after.toISOString(),
    publishedBefore: before.toISOString(),
  };
}

async function searchKeyword(keyword, dateParams) {
  const params = {
    key: ytConfig.apiKey,
    q: keyword,
    part: 'id',
    type: 'video',
    relevanceLanguage: 'en',
    order: 'viewCount',
    maxResults: ytConfig.maxResults,
    ...dateParams,
  };
  const resp = await axios.get(YT_SEARCH_API, { params });
  return (resp.data.items || []).map(item => item.id.videoId).filter(Boolean);
}

async function getVideoDetails(videoIds) {
  if (!videoIds.length) return [];
  const results = [];
  for (let i = 0; i < videoIds.length; i += 50) {
    const chunk = videoIds.slice(i, i + 50);
    const params = {
      key: ytConfig.apiKey,
      id: chunk.join(','),
      part: 'statistics,snippet,contentDetails',
    };
    const resp = await axios.get(YT_VIDEOS_API, { params });
    results.push(...(resp.data.items || []));
  }
  return results;
}

function normalize(item) {
  const s = item.snippet || {};
  const stats = item.statistics || {};
  return {
    platform: 'youtube',
    video_id: item.id,
    title: s.title || '',
    author: s.channelTitle || '',
    views: parseInt(stats.viewCount || '0', 10),
    likes: parseInt(stats.likeCount || '0', 10),
    url: `https://www.youtube.com/watch?v=${item.id}`,
    published_at: s.publishedAt || null,
    categoryId: s.categoryId || null,
  };
}

async function collect(isBootstrap) {
  if (!ytConfig.apiKey) {
    console.warn('  ⚠️  YouTube: YOUTUBE_API_KEY não configurada, pulando...');
    return [];
  }

  const dateParams = getDateWindow(isBootstrap);
  const allVideoIds = new Set();

  for (const keyword of keywords) {
    try {
      const ids = await searchKeyword(keyword, dateParams);
      ids.forEach(id => allVideoIds.add(id));
      await new Promise(r => setTimeout(r, 200));
    } catch (err) {
      console.error(`  ⚠️  YouTube search "${keyword}": ${err.message}`);
    }
  }

  if (!allVideoIds.size) return [];

  let details = [];
  try {
    details = await getVideoDetails([...allVideoIds]);
  } catch (err) {
    console.error(`  ⚠️  YouTube videos.list: ${err.message}`);
    return [];
  }

  return details
    .map(normalize)
    .filter(v => ytConfig.allowedCategories.has(v.categoryId));
}

module.exports = { collect };
