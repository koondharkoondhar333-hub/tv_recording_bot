# Telegram TV recording bot (starter project)

This is a standalone Node.js + Telegraf + FFmpeg example. It is **not connected to your NX Create bot yet**. It shows the recording workflow and must be deployed on a continuously running host/container that supports FFmpeg.

## Important limitations
- Record only streams you own or are explicitly authorized to record and redistribute.
- The previously shared IPTV playlist URL contained credentials. Do not paste it into this repository, and ask your provider to rotate those credentials.
- GitHub is source-code hosting, not a 1–2 hour recording server. GitHub Actions is not a reliable always-on bot/recording host.
- Standard Telegram Bot API uploads have a size limit. This example refuses to upload files larger than `MAX_TELEGRAM_MB` (default 49 MB). Long recordings may exceed it; use an authorized private storage/download-link workflow or a properly hosted Bot API server.
- This starter uses in-memory selections and does not persist active recordings across restarts.

## Configure
1. Keep the GitHub repository **Private**.
2. Add the project files to the repository.
3. Deploy the Dockerfile to a host that supports long-running containers and FFmpeg.
4. Set environment variables in the host dashboard:
   - `BOT_TOKEN`: Telegram bot token (never commit it).
   - `REQUIRED_CHANNELS`: comma-separated channel usernames, e.g. `@channel1,@channel2`.
   - `POGO_STREAM_URL`: authorized direct stream URL for Pogo.
   - `OTHER_STREAM_URL`: optional second authorized stream URL.
   - `VIDEO_BITRATE`: default `450k`.
   - `AUDIO_BITRATE`: default `64k`.
   - `MAX_TELEGRAM_MB`: default `49`.
5. Make the bot an administrator in required Telegram channels so `getChatMember` can verify membership.

## Run locally
Requires Node.js 20+ and FFmpeg installed:
```bash
cp .env.example .env
# edit .env with your own values
npm install
npm start
```

## For your existing NX Create bot
Your current NX Create code uses platform globals (`bot`, `db`) and may not support Node's `child_process` or FFmpeg. Do not paste `recorder.js` into that editor unless NX Create confirms those APIs are supported. The practical architecture is: NX Create bot sends a secured request to a separately hosted recording worker; the worker records and returns a permitted file or download link. The worker URL/auth design must be added after choosing a host.
