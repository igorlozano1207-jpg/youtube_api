'use strict';
const axios = require('axios');

const DISCORD_API = 'https://discord.com/api/v10';

const COLORS = {
  youtube:   0xff0000,  // vermelho YouTube
  tiktok:    0x010101,  // preto TikTok
  instagram: 0xe1306c,  // rosa Instagram
  summary:   0x57f287,  // verde sucesso
};

const PLATFORM_ICONS = {
  youtube:   '▶️',
  tiktok:    '🎵',
  instagram: '📸',
};

function fmtNum(n) {
  if (!n) return '—';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function buildSummaryEmbed(mode, counts) {
  const date = new Date().toLocaleDateString('pt-BR');
  const label = mode === 'bootstrap' ? 'Bootstrap' : `Daily ${date}`;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return {
    title: `🎬 Content Curator — ${label}`,
    description: total > 0
      ? `**${total} vídeos** curados para envio`
      : '😴 Nenhum vídeo novo encontrado.',
    color: COLORS.summary,
    fields: [
      { name: '▶️ YouTube',   value: String(counts.youtube   || 0), inline: true },
      { name: '🎵 TikTok',    value: String(counts.tiktok    || 0), inline: true },
      { name: '📸 Instagram', value: String(counts.instagram || 0), inline: true },
    ],
    footer: { text: `Gerado automaticamente • ${new Date().toISOString()}` },
    timestamp: new Date().toISOString(),
  };
}

function buildVideoEmbed(video) {
  const icon  = PLATFORM_ICONS[video.platform] || '🎬';
  const title = (video.title || '(sem título)').substring(0, 80);
  return {
    title: `${icon} ${title}`,
    color: COLORS[video.platform] || COLORS.summary,
    fields: [
      { name: '👤 Autor',    value: video.author ? `@${video.author}` : '—', inline: true },
      { name: '👁️ Views',   value: fmtNum(video.views),                      inline: true },
      { name: '❤️ Likes',   value: fmtNum(video.likes),                      inline: true },
      { name: '🔗 Assistir', value: `[Abrir](${video.url})`,                 inline: true },
    ],
  };
}

async function sendEmbeds(embeds, channelId, botToken) {
  const headers = {
    Authorization: `Bot ${botToken}`,
    'Content-Type': 'application/json',
  };
  for (let i = 0; i < embeds.length; i += 10) {
    await axios.post(
      `${DISCORD_API}/channels/${channelId}/messages`,
      { embeds: embeds.slice(i, i + 10) },
      { headers }
    );
    if (i + 10 < embeds.length) {
      await new Promise(r => setTimeout(r, 500));
    }
  }
}

async function sendCuratorReport(allVideos, mode, discordConfig) {
  const { channelId, botToken } = discordConfig;
  if (!channelId || !botToken) {
    console.error('  ⚠️  Discord: CURATOR_DISCORD_CHANNEL_ID ou DISCORD_BOT_TOKEN não configurado');
    return;
  }

  const byPlatform = { youtube: [], tiktok: [], instagram: [] };
  for (const v of allVideos) {
    if (byPlatform[v.platform]) byPlatform[v.platform].push(v);
  }

  const counts = {
    youtube:   byPlatform.youtube.length,
    tiktok:    byPlatform.tiktok.length,
    instagram: byPlatform.instagram.length,
  };

  try {
    await sendEmbeds([buildSummaryEmbed(mode, counts)], channelId, botToken);
  } catch (err) {
    console.error(`  ⚠️  Discord sumário: ${err.response?.data?.message || err.message}`);
    return;
  }

  if (allVideos.length === 0) return;

  for (const platform of ['youtube', 'tiktok', 'instagram']) {
    const videos = byPlatform[platform];
    if (!videos.length) continue;
    try {
      await sendEmbeds(videos.map(buildVideoEmbed), channelId, botToken);
    } catch (err) {
      console.error(`  ⚠️  Discord ${platform}: ${err.response?.data?.message || err.message}`);
    }
  }
}

module.exports = { sendCuratorReport };
