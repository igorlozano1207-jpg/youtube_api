'use strict';
require('dotenv').config();

const KEYWORDS = [
  'self improvement',
  'self-improvement',
  'personal development',
  'discipline',
  'motivation',
  'mindset',
  'productivity',
  'habits',
  'focus',
  'confidence',
  'stoicism',
  'dopamine detox',
  'gym motivation',
  'success mindset',
  'morning routine',
];

// YouTube categoryId permitidos (talking-head filter)
// 27=Education, 22=People&Blogs, 26=Howto&Style, 28=Science&Technology
const YT_ALLOWED_CATEGORIES = new Set(['27', '22', '26', '28']);

module.exports = {
  keywords: KEYWORDS,
  youtube: {
    apiKey: process.env.YOUTUBE_API_KEY,
    allowedCategories: YT_ALLOWED_CATEGORIES,
    maxResults: 50,
  },
  apify: {
    token: process.env.APIFY_TOKEN,
    maxResults: 50,
  },
  discord: {
    botToken: process.env.DISCORD_BOT_TOKEN,
    channelId: process.env.DISCORD_CHANNEL_ID,
  },
  db: {
    path: process.env.CURATOR_DB_PATH || './data/curator.db',
  },
  maxPerPlatform: parseInt(process.env.CURATOR_MAX_PER_PLATFORM || '50', 10),
};
