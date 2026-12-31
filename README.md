# Panel Bot Discord

1. Buat aplikasi di https://discord.com/developers/applications, buka menu Bot, salin token.
2. Undang bot (OAuth2 > URL Generator, scope `bot`) dengan izin: View Channels, Send Messages, Connect, Manage Channels, Move Members.
3. Pasang Node.js 22.12 atau lebih baru.
4. Salin `.env.example` menjadi `.env`, lalu isi.
5. Jalankan `npm install`, kemudian `npm start`.
6. Buka http://localhost:3000.

## Railway
1. Unggah isi folder ini ke repo GitHub (private). Jangan unggah `.env`.
2. Di Railway: New Project > Deploy from GitHub repo.
3. Di tab Variables isi `DISCORD_TOKEN`, `PANEL_PASSWORD`, `TRIGGER_CHANNEL_ID` (opsional).
4. Settings > Networking > Generate Domain, lalu buka URL itu di Chrome.

Catatan:
- Satu bot hanya bisa berada di satu voice channel per server.
- Setelah restart atau redeploy, bot perlu digabungkan lagi ke voice dan room lama dihapus manual.
- Gunakan password panjang dan jangan bagikan token.
