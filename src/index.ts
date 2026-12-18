import { setupBot, bot } from "./bot/index.js";
import { logger } from "./logger.js";
import { db } from "./db.js";
import { remnawave } from "./remnawave/client.js";
import { startReminderWorker, stopReminderWorker } from "./queue/reminder.js";
import { processPendingSyncQueue } from "./utils/pendingSync.js";
import { startYooKassaPoller, stopYooKassaPoller } from "./yookassa/poller.js";
import { startTrafficMonitor, stopTrafficMonitor } from "./traffic/monitor.js";

// Retry worker interval (SQLite-based, не требует Redis)
let pendingSyncInterval: NodeJS.Timeout | null = null;

async function main() {
  logger.info("Starting Remnawave bot...");

  // Проверяем подключение к БД
  await db.$connect();
  logger.info("Database connected");

  // Health check: проверяем доступность Remnawave API
  const rwHealth = await remnawave.healthCheck();
  if (rwHealth.ok) {
    logger.info({ mockMode: remnawave.isMockMode() }, "Remnawave API connected");
  } else if (!remnawave.isMockMode()) {
    // PROD режим без API = критическая ошибка, платежи не будут работать
    logger.error(
      { error: rwHealth.error },
      "FATAL: Remnawave API unavailable in production mode. Exiting."
    );
    process.exit(1);
  } else {
    // Mock mode — можно работать без API
    logger.warn(
      { error: rwHealth.error, mockMode: true },
      "Remnawave API unavailable (mock mode, continuing)"
    );
  }

  // Запускаем бота
  setupBot();

  // Запускаем worker для напоминаний (graceful degradation если Redis недоступен)
  const reminderStarted = await startReminderWorker(bot);
  if (!reminderStarted) {
    logger.info("Bot starting without reminders (Redis unavailable)");
  }

  // Запускаем YooKassa payment poller
  await startYooKassaPoller();

  // Запускаем мониторинг трафика
  startTrafficMonitor();

  await bot.start({
    onStart: (botInfo) => {
      logger.info({ username: botInfo.username }, "Bot started");

      // Запускаем retry worker для pending sync операций (каждые 5 минут)
      pendingSyncInterval = setInterval(async () => {
        try {
          const result = await processPendingSyncQueue();
          if (result.processed > 0 || result.failed > 0) {
            logger.info(result, "Pending sync queue processed");
          }
        } catch (error) {
          logger.error({ error: (error as Error).message }, "Pending sync worker error");
        }
      }, 5 * 60 * 1000); // 5 минут
    },
  });
}

main().catch((error) => {
  logger.error({ error }, "Failed to start bot");
  process.exit(1);
});

// Graceful shutdown
async function shutdown() {
  logger.info("Shutting down...");
  if (pendingSyncInterval) {
    clearInterval(pendingSyncInterval);
  }
  stopYooKassaPoller();
  stopTrafficMonitor();
  await stopReminderWorker();
  await db.$disconnect();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
