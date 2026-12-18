import { db } from "../db.js";
import { logger } from "../logger.js";
import { remnawave } from "../remnawave/client.js";
import { bot } from "../bot/index.js";
import { texts } from "../texts/ru.js";
import { trafficWarningKeyboard, trafficBoostKeyboard } from "../bot/keyboards/index.js";
import { formatDateMsk } from "../utils/date.js";

const CHECK_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes
const WARNING_THRESHOLD = 0.8; // 80%
const EXHAUSTED_THRESHOLD = 1.0; // 100%
const BATCH_DELAY_MS = 500; // delay between API calls to avoid rate limiting

let checkInterval: NodeJS.Timeout | null = null;

export function startTrafficMonitor(): void {
  if (remnawave.isMockMode()) {
    logger.info("Traffic monitor not started (mock mode)");
    return;
  }

  logger.info({ intervalMs: CHECK_INTERVAL_MS }, "Starting traffic monitor");

  // First run after 60 seconds (let bot fully start)
  setTimeout(() => {
    checkAllUsersTraffic().catch((err) => {
      logger.error({ error: (err as Error).message }, "Initial traffic check failed");
    });
  }, 60000);

  // Periodic runs
  checkInterval = setInterval(async () => {
    try {
      await checkAllUsersTraffic();
    } catch (error) {
      logger.error({ error: (error as Error).message }, "Traffic monitor error");
    }
  }, CHECK_INTERVAL_MS);
}

export function stopTrafficMonitor(): void {
  if (checkInterval) {
    clearInterval(checkInterval);
    checkInterval = null;
    logger.info("Traffic monitor stopped");
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function checkAllUsersTraffic(): Promise<void> {
  const now = new Date();

  // Get users with active subscriptions who haven't been notified about exhaustion yet
  const users = await db.user.findMany({
    where: {
      rwUuid: { not: null },
      subscription: {
        expiresAt: { gt: now },
        status: { in: ["active", "trial"] },
        trafficExhaustedAt: null, // skip users already notified about exhaustion
      },
    },
    include: { subscription: true },
  });

  if (users.length === 0) return;

  let warned = 0;
  let exhausted = 0;

  for (const user of users) {
    try {
      const trafficInfo = await remnawave.getTrafficInfo(user.telegramId);

      // Skip users with unlimited traffic (limitMB === 0)
      if (trafficInfo.limitMB <= 0) continue;

      const usageRatio = trafficInfo.usedMB / trafficInfo.limitMB;

      // Check for exhaustion first (100%+)
      if (usageRatio >= EXHAUSTED_THRESHOLD && !user.subscription!.trafficExhaustedAt) {
        await sendExhaustedNotification(user, trafficInfo);
        exhausted++;
      }
      // Check for warning (80%+)
      else if (usageRatio >= WARNING_THRESHOLD && !user.subscription!.trafficWarningAt) {
        await sendWarningNotification(user, trafficInfo);
        warned++;
      }

      // Small delay between API calls
      await sleep(BATCH_DELAY_MS);
    } catch (error) {
      logger.warn(
        { telegramId: user.telegramId.toString(), error: (error as Error).message },
        "Failed to check traffic for user"
      );
    }
  }

  if (warned > 0 || exhausted > 0) {
    logger.info(
      { checked: users.length, warned, exhausted },
      "Traffic check completed"
    );
  }
}

async function sendWarningNotification(
  user: { telegramId: bigint; subscription: { id: number } | null },
  trafficInfo: { usedMB: number; limitMB: number }
): Promise<void> {
  const usedGB = Math.round(trafficInfo.usedMB / 1024 * 10) / 10;
  const limitGB = Math.round(trafficInfo.limitMB / 1024);
  const percent = Math.round((trafficInfo.usedMB / trafficInfo.limitMB) * 100);

  try {
    await bot.api.sendMessage(
      user.telegramId.toString(),
      texts.payment.trafficWarning(usedGB, limitGB, percent),
      { reply_markup: trafficWarningKeyboard() }
    );

    // Mark as warned
    if (user.subscription) {
      await db.subscription.update({
        where: { id: user.subscription.id },
        data: { trafficWarningAt: new Date() },
      });
    }

    logger.info(
      { telegramId: user.telegramId.toString(), usedGB, limitGB, percent },
      "Traffic warning sent"
    );
  } catch (error) {
    logger.warn(
      { telegramId: user.telegramId.toString(), error: (error as Error).message },
      "Failed to send traffic warning"
    );
  }
}

async function sendExhaustedNotification(
  user: { telegramId: bigint; subscription: { id: number; expiresAt: Date } | null },
  trafficInfo: { usedMB: number; limitMB: number }
): Promise<void> {
  const expiresAtStr = user.subscription ? formatDateMsk(user.subscription.expiresAt) : "";

  try {
    await bot.api.sendMessage(
      user.telegramId.toString(),
      texts.payment.trafficExhausted(expiresAtStr),
      { reply_markup: trafficBoostKeyboard() }
    );

    // Mark as exhausted
    if (user.subscription) {
      await db.subscription.update({
        where: { id: user.subscription.id },
        data: { trafficExhaustedAt: new Date() },
      });
    }

    logger.info(
      { telegramId: user.telegramId.toString() },
      "Traffic exhausted notification sent"
    );
  } catch (error) {
    logger.warn(
      { telegramId: user.telegramId.toString(), error: (error as Error).message },
      "Failed to send traffic exhausted notification"
    );
  }
}
