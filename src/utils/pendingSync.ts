/**
 * Утилита для управления очередью отложенных операций синхронизации с Remnawave.
 * Когда API недоступен, операции сохраняются в БД и retry worker подберёт их позже.
 */

import { db } from "../db.js";
import { logger } from "../logger.js";
import { remnawave } from "../remnawave/client.js";

export type PendingSyncOperation = "update_expiry" | "referral_bonus";

export interface UpdateExpiryPayload {
  expireAt: string; // ISO date
  telegramId: string;
}

export interface ReferralBonusPayload {
  bonusDays: number;
  referrerTelegramId: string;
  referredTelegramId: string;
  currentExpiresAt?: string; // ISO date, если есть активная подписка
}

/**
 * Добавляет операцию в очередь для retry.
 */
export async function queuePendingSync(
  operation: PendingSyncOperation,
  targetUuid: string,
  payload: UpdateExpiryPayload | ReferralBonusPayload
): Promise<void> {
  try {
    await db.pendingSync.create({
      data: {
        operation,
        targetUuid,
        payload: JSON.stringify(payload),
        status: "pending",
      },
    });
    logger.info({ operation, targetUuid }, "Operation queued for retry");
  } catch (error) {
    logger.error(
      { operation, targetUuid, error: error instanceof Error ? error.message : "Unknown" },
      "Failed to queue pending sync operation"
    );
  }
}

/**
 * Обрабатывает одну pending операцию.
 * При успехе также обновляет локальную БД для атомарности.
 * @returns true если успешно, false если нужен retry
 */
async function processPendingOperation(
  id: number,
  operation: PendingSyncOperation,
  targetUuid: string,
  payload: string
): Promise<boolean> {
  try {
    const data = JSON.parse(payload);

    if (operation === "update_expiry") {
      const { expireAt, telegramId } = data as UpdateExpiryPayload;
      const newExpiresAt = new Date(expireAt);

      // 1. Обновляем в Remnawave
      await remnawave.updateUserExpiry(targetUuid, newExpiresAt);

      // 2. Обновляем локальную БД
      const user = await db.user.findUnique({
        where: { telegramId: BigInt(telegramId) },
        include: { subscription: true },
      });

      if (user?.subscription) {
        await db.subscription.update({
          where: { id: user.subscription.id },
          data: { expiresAt: newExpiresAt, status: "active" },
        });
      }

      logger.info({ id, targetUuid, expireAt }, "Pending update_expiry completed");
      return true;
    }

    if (operation === "referral_bonus") {
      const { bonusDays, referrerTelegramId, currentExpiresAt } = data as ReferralBonusPayload;

      // Вычисляем новую дату
      const now = new Date();
      let newExpiresAt: Date;

      if (currentExpiresAt && new Date(currentExpiresAt) > now) {
        newExpiresAt = new Date(new Date(currentExpiresAt).getTime() + bonusDays * 24 * 60 * 60 * 1000);
      } else {
        newExpiresAt = new Date(now.getTime() + bonusDays * 24 * 60 * 60 * 1000);
      }

      // 1. Обновляем в Remnawave
      await remnawave.updateUserExpiry(targetUuid, newExpiresAt);

      // 2. Обновляем локальную БД реферера
      const referrer = await db.user.findUnique({
        where: { telegramId: BigInt(referrerTelegramId) },
        include: { subscription: true },
      });

      if (referrer) {
        if (referrer.subscription) {
          await db.subscription.update({
            where: { id: referrer.subscription.id },
            data: { expiresAt: newExpiresAt, status: "active" },
          });
        } else {
          await db.subscription.create({
            data: {
              userId: referrer.id,
              status: "active",
              expiresAt: newExpiresAt,
            },
          });
        }
      }

      logger.info({ id, targetUuid, bonusDays, newExpiresAt }, "Pending referral_bonus completed with local DB update");
      return true;
    }

    logger.warn({ id, operation }, "Unknown pending sync operation");
    return false;
  } catch (error) {
    logger.error(
      { id, operation, targetUuid, error: error instanceof Error ? error.message : "Unknown" },
      "Failed to process pending sync operation"
    );
    return false;
  }
}

/**
 * Retry worker: обрабатывает pending операции из очереди.
 * Вызывать периодически (например, каждые 5 минут).
 */
export async function processPendingSyncQueue(): Promise<{ processed: number; failed: number }> {
  // Находим pending операции где attempts < maxAttempts
  const pending = await db.pendingSync.findMany({
    where: {
      status: "pending",
    },
    orderBy: { createdAt: "asc" },
    take: 10, // batch size
  });

  // Фильтруем те что ещё можно retry
  const retryable = pending.filter(item => item.attempts < item.maxAttempts);

  if (retryable.length === 0) {
    return { processed: 0, failed: 0 };
  }

  let processed = 0;
  let failed = 0;

  for (const item of retryable) {
    // Помечаем как processing
    await db.pendingSync.update({
      where: { id: item.id },
      data: { status: "processing", attempts: item.attempts + 1 },
    });

    const success = await processPendingOperation(
      item.id,
      item.operation as PendingSyncOperation,
      item.targetUuid,
      item.payload
    );

    if (success) {
      await db.pendingSync.update({
        where: { id: item.id },
        data: { status: "completed" },
      });
      processed++;
    } else {
      const newStatus = item.attempts + 1 >= item.maxAttempts ? "failed" : "pending";
      await db.pendingSync.update({
        where: { id: item.id },
        data: {
          status: newStatus,
          lastError: "Processing failed",
        },
      });
      if (newStatus === "failed") {
        failed++;
      }
    }
  }

  if (processed > 0 || failed > 0) {
    logger.info({ processed, failed, total: retryable.length }, "Pending sync queue processed");
  }
  return { processed, failed };
}

/**
 * Логирует подозрительную реферальную активность.
 */
export async function logAbuseAttempt(
  referrerId: number,
  referredId: number,
  reason: string,
  details?: Record<string, unknown>
): Promise<void> {
  try {
    await db.abuseLog.create({
      data: {
        referrerId,
        referredId,
        reason,
        details: details ? JSON.stringify(details) : null,
        actionTaken: "flagged",
      },
    });
    logger.warn({ referrerId, referredId, reason, details }, "Abuse attempt logged");
  } catch (error) {
    logger.error(
      { referrerId, referredId, reason, error: error instanceof Error ? error.message : "Unknown" },
      "Failed to log abuse attempt"
    );
  }
}
