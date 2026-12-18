# Remnawave Bot

TypeScript Telegram bot for managing VPN subscriptions backed by the Remnawave panel API, Prisma, Redis/BullMQ reminders, referral bonuses, and YooKassa payment polling.

## Features

- **Remnawave Panel Sync (`src/remnawave/`)**: User provisioning, traffic/device limits, subscription URLs, trial activation, and background reconciliation.
- **Payments & Trials (`src/yookassa/`)**: YooKassa checkout creation, status polling, automatic subscription activation, and 1-day trial flow.
- **Reminders & Referrals**: Redis/BullMQ scheduled expiration reminders and Telegram deep-link referral bonuses.
- **Admin Controls**: In-bot admin panel for user lookup, subscription extensions, and diagnostics.

## Requirements

- Node.js `>= 20`
- Redis (`docker-compose.yml` included)
- Remnawave panel API URL and token

## Quick Start

```bash
git clone https://github.com/T58574/remnawave-bot.git
cd remnawave-bot

npm install
cp .env.example .env
# Fill in BOT_TOKEN, RW_URL, RW_TOKEN, ADMIN_TELEGRAM_ID, and optional YOOKASSA_* keys

docker compose up -d
npx prisma migrate deploy

npm run build
npm start
```

## License

MIT. See [LICENSE](LICENSE).
