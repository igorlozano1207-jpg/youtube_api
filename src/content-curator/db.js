'use strict';
const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const { db: dbConfig } = require('./config');

let _db = null;
let _dbPath = null;

async function getDb() {
  if (_db) return _db;

  _dbPath = path.resolve(dbConfig.path);
  const dir = path.dirname(_dbPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const SQL = await initSqlJs();

  if (fs.existsSync(_dbPath)) {
    const fileBuffer = fs.readFileSync(_dbPath);
    _db = new SQL.Database(fileBuffer);
  } else {
    _db = new SQL.Database();
  }

  return _db;
}

function persist() {
  if (!_db || !_dbPath) return;
  const data = _db.export();
  fs.writeFileSync(_dbPath, Buffer.from(data));
}

async function init() {
  const db = await getDb();
  db.run(`
    CREATE TABLE IF NOT EXISTS sent_videos (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      platform     TEXT NOT NULL,
      video_id     TEXT NOT NULL,
      title        TEXT,
      author       TEXT,
      views        INTEGER,
      likes        INTEGER,
      url          TEXT NOT NULL,
      sent_at      TEXT NOT NULL,
      published_at TEXT,
      UNIQUE(platform, video_id)
    );
    CREATE INDEX IF NOT EXISTS idx_platform_video ON sent_videos(platform, video_id);
  `);
  persist();
}

async function isBootstrap() {
  const db = await getDb();
  const result = db.exec('SELECT COUNT(*) as cnt FROM sent_videos');
  if (!result.length) return true;
  const cnt = result[0].values[0][0];
  return cnt === 0;
}

async function getAlreadySentIds(platform) {
  const db = await getDb();
  const result = db.exec(
    `SELECT video_id FROM sent_videos WHERE platform = '${platform.replace(/'/g, "''")}'`
  );
  if (!result.length) return new Set();
  return new Set(result[0].values.map(row => String(row[0])));
}

async function markSent(videos) {
  if (!videos.length) return;
  const db = await getDb();
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO sent_videos
      (platform, video_id, title, author, views, likes, url, sent_at, published_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const v of videos) {
    stmt.run([
      v.platform,
      String(v.video_id),
      v.title || null,
      v.author || null,
      v.views || 0,
      v.likes || 0,
      v.url,
      now,
      v.published_at || null,
    ]);
  }
  stmt.free();
  persist();
}

module.exports = { init, isBootstrap, getAlreadySentIds, markSent };
