import express from 'express';
import { timingSafeEqual } from 'node:crypto';
import { Client, GatewayIntentBits, ChannelType, PermissionFlagsBits } from 'discord.js';
import { joinVoiceChannel, getVoiceConnection } from '@discordjs/voice';

const { DISCORD_TOKEN, PANEL_PASSWORD, TRIGGER_CHANNEL_ID, PORT = 3000 } = process.env;
if (!DISCORD_TOKEN || !PANEL_PASSWORD) throw new Error('Isi DISCORD_TOKEN dan PANEL_PASSWORD di .env');

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates] });
const rooms = new Set();

client.on('voiceStateUpdate', async (before, after) => {
  try {
    if (TRIGGER_CHANNEL_ID && after.channelId === TRIGGER_CHANNEL_ID && before.channelId !== after.channelId && !after.member.user.bot) {
      const room = await after.guild.channels.create({
        name: `Kelas ${after.member.displayName}`.slice(0, 100),
        type: ChannelType.GuildVoice,
        parent: after.channel.parentId
      });
      rooms.add(room.id);
      await after.setChannel(room).catch(async () => { rooms.delete(room.id); await room.delete(); });
    }
    const old = before.channel;
    if (old && rooms.has(old.id) && !old.members.some(m => !m.user.bot)) {
      rooms.delete(old.id);
      await old.delete();
    }
  } catch (e) { console.error('Auto-room:', e.message); }
});

const app = express();
app.set('trust proxy', 1);
app.use(express.json());
const fails = new Map();
setInterval(() => fails.clear(), 15 * 60_000).unref();
app.use(express.static('public'));
app.use('/api', (req, res, next) => {
  if ((fails.get(req.ip) || 0) >= 10) return res.status(429).json({ error: 'Terlalu banyak percobaan, tunggu 15 menit' });
  const a = Buffer.from(req.get('x-password') || ''), b = Buffer.from(PANEL_PASSWORD);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    fails.set(req.ip, (fails.get(req.ip) || 0) + 1);
    return res.status(401).json({ error: 'Password salah' });
  }
  if (!client.isReady()) return res.status(503).json({ error: 'Bot belum online' });
  next();
});

app.get('/api/status', (req, res) => {
  res.json({
    name: client.user.username,
    ping: Math.max(0, Math.round(client.ws.ping)),
    uptime: Math.floor(client.uptime / 1000),
    rooms: rooms.size,
    guilds: client.guilds.cache.map(g => {
      const me = g.members.me;
      return {
        id: g.id, name: g.name,
        voice: me.voice.channelId, mute: me.voice.selfMute, deaf: me.voice.selfDeaf,
        voiceChannels: g.channels.cache.filter(c => c.type === ChannelType.GuildVoice).map(c => ({ id: c.id, name: c.name })),
        textChannels: g.channels.cache.filter(c => c.type === ChannelType.GuildText &&
          c.permissionsFor(me).has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])).map(c => ({ id: c.id, name: c.name }))
      };
    })
  });
});

app.post('/api/voice', (req, res) => {
  const { guildId, channelId, mute = false, deaf = false } = req.body;
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return res.status(404).json({ error: 'Server tidak ditemukan' });
  if (!channelId) { getVoiceConnection(guildId)?.destroy(); return res.json({ ok: true }); }
  const channel = guild.channels.cache.get(channelId);
  if (channel?.type !== ChannelType.GuildVoice || !channel.joinable)
    return res.status(400).json({ error: 'Bot tidak bisa masuk ke channel itu' });
  joinVoiceChannel({ channelId, guildId, adapterCreator: guild.voiceAdapterCreator, selfMute: !!mute, selfDeaf: !!deaf });
  res.json({ ok: true });
});

app.post('/api/announce', async (req, res) => {
  const { channelId, message } = req.body;
  const channel = client.channels.cache.get(channelId);
  if (channel?.type !== ChannelType.GuildText || !message?.trim() || message.length > 2000)
    return res.status(400).json({ error: 'Pilih channel dan isi pesan (maks. 2000 karakter)' });
  try { await channel.send({ content: message, allowedMentions: { parse: [] } }); res.json({ ok: true }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

await client.login(DISCORD_TOKEN);
app.listen(PORT, '0.0.0.0', () => console.log(`Panel aktif di port ${PORT}`));
