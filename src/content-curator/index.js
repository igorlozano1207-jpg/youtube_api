'use strict';
require('dotenv').config();

const db = require('./db');
const youtube = require('./providers/youtube');
const tiktok = require('./providers/tiktok');
const instagram = require('./providers/instagram');
const { sendCuratorReport } = require('./discord/formatter');
const config = require('./config');

const PLATFORMS = [
  { name: 'youtube',   mod: youtube },
  { name: 'tiktok',    mod: tiktok },
  { name: 'instagram', mod: instagram },
];

async function run() {
  console.log('🎬 Content Curator iniciando...');

  await db.init();
  const bootstrap = await db.isBootstrap();
  const mode = bootstrap ? 'bootstrap' : 'daily';
  console.log(`📊 Modo: ${mode}`);

  const allVideos = [];

  for (const { name, mod } of PLATFORMS) {
    console.log(`  🔍 Coletando ${name}...`);
    let videos = [];
    try {
      videos = await mod.collect(bootstrap);
      console.log(`     ${name}: ${videos.length} vídeo(s) coletado(s)`);
    } catch (err) {
      console.error(`  ❌ ${name}: ${err.message}`);
      continue;
    }

    const sentIds = await db.getAlreadySentIds(name);
    const fresh = videos.filter(v => !sentIds.has(String(v.video_id)));
    console.log(`     ${name}: ${fresh.length} novo(s) (${videos.length - fresh.length} já enviado(s))`);

    fresh.sort((a, b) => (b.views || 0) - (a.views || 0));
    allVideos.push(...fresh.slice(0, config.maxPerPlatform));
  }

  console.log(`\n📦 Total para enviar: ${allVideos.length} vídeo(s)`);

  console.log('💬 Enviando para Discord...');
  await sendCuratorReport(allVideos, mode, {
    channelId: config.discord.channelId,
    botToken:  config.discord.botToken,
  });

  if (allVideos.length > 0) {
    await db.markSent(allVideos);
    console.log(`✅ ${allVideos.length} vídeo(s) marcado(s) no SQLite`);
  }

  console.log('\n✅ Content Curator concluído!');
}

run().catch(err => {
  console.error('❌ Content Curator falhou:', err);
  process.exit(1);
});
