import { db } from "../db.js";
import { logger } from "../logger.js";
import { yookassa, PaymentStatus } from "./client.js";
import { activateSubscription } from "./activator.js";
import { bot } from "../bot/index.js";
import { texts } from "../texts/ru.js";
import { yookassaCanceledKeyboard } from "../bot/keyboards/index.js";

// Constants
const POLL_INTERVAL_MS = 30 * 1000; // 30 seconds
const MAX_PENDING_AGE_HOURS = 24; // stop checking payments older than 24h
const MAX_CHECK_ATTEMPTS = 100; // ~50 minutes of checking

let pollInterval: NodeJS.Timeout | null = null;

export async function startYooKassaPoller(): Promise<void> {
  if (!yookassa.isConfigured()) {
    logger.info("YooKassa poller not started (not configured)");
    return;
  }

  logger.info({ intervalMs: POLL_INTERVAL_MS }, "Starting YooKassa payment poller");

  // First run after 5 seconds
  setTimeout(() => {
    processPendingPayments().catch((err) => {
      logger.error({ error: (err as Error).message }, "Initial YooKassa poll failed");
    });
  }, 5000);

  // Periodic runs
  pollInterval = setInterval(async () => {
    try {
      await processPendingPayments();
    } catch (error) {
      logger.error({ error: (error as Error).message }, "YooKassa poller error");
    }
  }, POLL_INTERVAL_MS);
}

export function stopYooKassaPoller(): void {
  if (pollInterval) {
    clearInterval(pollInterval);
    pollInterval = null;
    logger.info("YooKassa poller stopped");
  }
}

async function processPendingPayments(): Promise<{
  processed: number;
  succeeded: number;
  canceled: number;
}> {
  const cutoffDate = new Date(Date.now() - MAX_PENDING_AGE_HOURS * 60 * 60 * 1000);

  // Find pending payments to check
  const pendingPayments = await db.yooKassaPayment.findMany({
    where: {
      status: "pending",
      createdAt: { gte: cutoffDate },
      checkAttempts: { lt: MAX_CHECK_ATTEMPTS },
    },
    include: {
      user: {
        include: { subscription: true, payments: { where: { status: "confirmed" } } },
      },
    },
    orderBy: { createdAt: "asc" },
    take: 50, // batch size
  });

  if (pendingPayments.length === 0) {
    return { processed: 0, succeeded: 0, canceled: 0 };
  }

  let succeeded = 0;
  let canceled = 0;

  for (const payment of pendingPayments) {
    try {
      const status = await yookassa.getPaymentStatus(payment.paymentId);

      // Update lastCheckedAt and checkAttempts
      await db.yooKassaPayment.update({
        where: { id: payment.id },
        data: {
          lastCheckedAt: new Date(),
          checkAttempts: payment.checkAttempts + 1,
        },
      });

      if (status.status === "succeeded") {
        await handleSucceededPayment(payment, status.paidAt);
        succeeded++;
      } else if (status.status === "canceled") {
        await handleCanceledPayment(payment, status.cancelReason);
        canceled++;
      }
      // pending — do nothing, check on next iteration
    } catch (error) {
      logger.error(
        {
          paymentId: payment.paymentId,
          error: (error as Error).message,
        },
        "Failed to check payment status"
      );
    }
  }

  if (succeeded > 0 || canceled > 0) {
    logger.info(
      { processed: pendingPayments.length, succeeded, canceled },
      "YooKassa payments processed"
    );
  }

  return { processed: pendingPayments.length, succeeded, canceled };
}

interface PaymentWithUser {
  id: number;
  paymentId: string;
  userId: number;
  amount: number;
  plan: string;
  status: string;
  user: {
    id: number;
    telegramId: bigint;
    username: string | null;
    rwUuid: string | null;
    subscriptionUrl: string | null;
    subscription: {
      id: number;
      status: string;
      expiresAt: Date;
    } | null;
    payments: { status: string }[];
  };
}

async function handleSucceededPayment(
  payment: PaymentWithUser,
  paidAt?: Date
): Promise<void> {
  const { user } = payment;

  logger.info(
    {
      paymentId: payment.paymentId,
      telegramId: user.telegramId.toString(),
      plan: payment.plan,
    },
    "YooKassa payment succeeded, activating subscription"
  );

  // 1. Update payment status
  await db.yooKassaPayment.update({
    where: { id: payment.id },
    data: {
      status: "succeeded",
      paidAt: paidAt ?? new Date(),
    },
  });

  // 2. Activate subscription
  const result = await activateSubscription({
    user: {
      id: user.id,
      telegramId: user.telegramId,
      username: user.username,
      rwUuid: user.rwUuid,
      subscriptionUrl: user.subscriptionUrl,
      subscription: user.subscription,
      confirmedPaymentsCount: user.payments.length,
    },
    plan: payment.plan,
    paymentAmount: payment.amount,
  });

  if (!result.success) {
    logger.error(
      {
        paymentId: payment.paymentId,
        telegramId: user.telegramId.toString(),
        error: result.error,
      },
      "Failed to activate subscription after YooKassa payment"
    );
    return;
  }

  // 3. Notify user
  try {
    await bot.api.sendMessage(
      user.telegramId.toString(),
      texts.payment.yookassaSuccess(result.expiresAtStr),
      { reply_markup: { inline_keyboard: [[{ text: texts.buttons.status, callback_data: "status" }]] } }
    );
  } catch (notifyError) {
    logger.warn(
      {
        telegramId: user.telegramId.toString(),
        error: (notifyError as Error).message,
      },
      "Failed to notify user about successful payment"
    );
  }
}

async function handleCanceledPayment(
  payment: PaymentWithUser,
  cancelReason?: string
): Promise<void> {
  const { user } = payment;

  logger.info(
    {
      paymentId: payment.paymentId,
      telegramId: user.telegramId.toString(),
      reason: cancelReason,
    },
    "YooKassa payment canceled"
  );

  // 1. Update payment status
  await db.yooKassaPayment.update({
    where: { id: payment.id },
    data: {
      status: "canceled",
      canceledAt: new Date(),
      cancelReason,
    },
  });

  // 2. Clear pending payment from user
  await db.user.update({
    where: { id: user.id },
    data: {
      pendingPaymentPlan: null,
      pendingPaymentAmount: null,
    },
  });

  // 3. Notify user
  try {
    await bot.api.sendMessage(
      user.telegramId.toString(),
      texts.payment.yookassaCanceled(cancelReason),
      { reply_markup: yookassaCanceledKeyboard() }
    );
  } catch (notifyError) {
    logger.warn(
      {
        telegramId: user.telegramId.toString(),
        error: (notifyError as Error).message,
      },
      "Failed to notify user about canceled payment"
    );
  }
}
