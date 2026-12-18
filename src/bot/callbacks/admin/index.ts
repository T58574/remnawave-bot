import { Composer, Context } from "grammy";
import { config } from "../../../config.js";
import { logger } from "../../../logger.js";
import { texts } from "../../../texts/ru.js";
import { adminRateLimitMiddleware } from "../../middleware/rate-limit.js";
import { adminConfirmPaymentCallback, adminRejectPaymentCallback } from "../payment.js";
import {
  adminMainKeyboard,
  adminMetricsBackKeyboard,
  adminPaymentsKeyboard,
  adminUsersKeyboard,
  adminBroadcastKeyboard,
  adminSystemKeyboard,
  adminUserCardKeyboard,
  adminAddDaysKeyboard,
  adminPaymentsBackKeyboard,
  adminBackKeyboard,
} from "../../keyboards/admin.js";
import { db } from "../../../db.js";
import { remnawave } from "../../../remnawave/client.js";
import { formatDateMsk } from "../../../utils/date.js";
import { bot } from "../../index.js";
import { pricing } from "../../../config.js";
import { PLANS } from "../payment.js";

// Admin middleware
function isAdmin(ctx: Context): boolean {
  const telegramId = ctx.from?.id;
  if (!telegramId || !config.ADMIN_TELEGRAM_ID) {
    return false;
  }
  return BigInt(telegramId) === config.ADMIN_TELEGRAM_ID;
}

// Create admin composer
export const adminComposer = new Composer();

// 🛡️ Rate limiting для админских операций (защита от случайного спама)
adminComposer.use(adminRateLimitMiddleware);

// 💳 Admin payment callbacks (confirm/reject) — централизованно здесь
adminComposer.callbackQuery(/^admin_confirm_payment_/, adminConfirmPaymentCallback);
adminComposer.callbackQuery(/^admin_reject_payment_/, adminRejectPaymentCallback);

// Back to main admin menu
adminComposer.callbackQuery("admin_back", async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();
  await ctx.editMessageText(texts.admin.panel.main, {
    reply_markup: adminMainKeyboard(),
  });
});

// ==================== METRICS ====================

adminComposer.callbackQuery("admin_metrics", async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();
  await ctx.editMessageText("📊 Выбери период:", {
    reply_markup: adminMetricsBackKeyboard(),
  });
});

async function getMetrics(periodDays: number) {
  const now = new Date();
  const periodStart = new Date(now.getTime() - periodDays * 24 * 60 * 60 * 1000);

  // Новые юзеры
  const newUsers = await db.user.count({
    where: { createdAt: { gte: periodStart } },
  });

  // Активировали триал (есть subscription)
  const trialActivated = await db.user.count({
    where: {
      createdAt: { gte: periodStart },
      subscription: { isNot: null },
    },
  });

  // Оплатили (status = active)
  const paidUsers = await db.subscription.count({
    where: {
      status: "active",
      updatedAt: { gte: periodStart },
    },
  });

  // Pending платежи
  const pendingPayments = await db.user.count({
    where: { pendingPaymentPlan: { not: null } },
  });

  // Подтвержденные платежи за период
  const confirmedPayments = await db.payment.count({
    where: {
      status: "confirmed",
      createdAt: { gte: periodStart },
    },
  });

  // Выручка
  const revenueData = await db.payment.aggregate({
    _sum: { amount: true },
    where: {
      status: "confirmed",
      createdAt: { gte: periodStart },
    },
  });

  // Рефералы
  const referralsCreated = await db.referral.count({
    where: { createdAt: { gte: periodStart } },
  });

  // Рефералы, которые оплатили
  const referralsPaid = await db.referral.count({
    where: {
      createdAt: { gte: periodStart },
      referred: {
        subscription: {
          status: "active",
        },
      },
    },
  });

  const trialRate = newUsers > 0 ? Math.round((trialActivated / newUsers) * 100) : 0;
  const conversionRate = trialActivated > 0 ? Math.round((paidUsers / trialActivated) * 100) : 0;

  return {
    newUsers,
    trialActivated,
    trialRate,
    paidUsers,
    conversionRate,
    pendingPayments,
    confirmedPayments,
    revenue: revenueData._sum.amount ?? 0,
    referralsCreated,
    referralsPaid,
  };
}

adminComposer.callbackQuery("admin_metrics_today", async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();

  const data = await getMetrics(1);
  await ctx.editMessageText(texts.admin.panel.metrics("сегодня", data), {
    reply_markup: adminMetricsBackKeyboard(),
  });
});

adminComposer.callbackQuery("admin_metrics_7d", async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();

  const data = await getMetrics(7);
  await ctx.editMessageText(texts.admin.panel.metrics("7 дней", data), {
    reply_markup: adminMetricsBackKeyboard(),
  });
});

adminComposer.callbackQuery("admin_metrics_30d", async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();

  const data = await getMetrics(30);
  await ctx.editMessageText(texts.admin.panel.metrics("30 дней", data), {
    reply_markup: adminMetricsBackKeyboard(),
  });
});

// ==================== PAYMENTS ====================

adminComposer.callbackQuery("admin_payments", async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();
  await ctx.editMessageText("💳 Управление платежами:", {
    reply_markup: adminPaymentsKeyboard(),
  });
});

adminComposer.callbackQuery("admin_pending_payments", async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();

  const pendingUsers = await db.user.findMany({
    where: { pendingPaymentPlan: { not: null } },
    orderBy: { updatedAt: "desc" },
    take: 20,
  });

  if (pendingUsers.length === 0) {
    await ctx.editMessageText(texts.admin.panel.pendingPayments(0), {
      reply_markup: adminPaymentsBackKeyboard(),
    });
    return;
  }

  let message = texts.admin.panel.pendingPayments(pendingUsers.length) + "\n\n";

  for (let i = 0; i < pendingUsers.length; i++) {
    const user = pendingUsers[i];
    const plan = PLANS[user.pendingPaymentPlan as keyof typeof PLANS];
    message += texts.admin.panel.pendingPaymentItem(
      i + 1,
      user.username,
      user.telegramId,
      plan?.name ?? user.pendingPaymentPlan ?? "",
      user.pendingPaymentAmount ?? 0,
      formatDateMsk(user.updatedAt)
    ) + "\n\n";
  }

  // Для каждого pending платежа отправляем отдельное сообщение с кнопками
  await ctx.editMessageText(message.trim(), {
    reply_markup: adminPaymentsBackKeyboard(),
  });
});

adminComposer.callbackQuery("admin_payment_history", async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();

  const payments = await db.payment.findMany({
    where: { status: "confirmed" },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { user: true },
  });

  if (payments.length === 0) {
    await ctx.editMessageText("📜 История пуста", {
      reply_markup: adminPaymentsBackKeyboard(),
    });
    return;
  }

  let message = texts.admin.panel.paymentHistory(payments.length) + "\n\n";

  for (let i = 0; i < payments.length; i++) {
    const p = payments[i];
    const statusEmoji = p.status === "confirmed" ? "✅" : p.status === "rejected" ? "❌" : "⏳";
    message += texts.admin.panel.paymentHistoryItem(
      i + 1,
      p.user.username,
      p.user.telegramId,
      PLANS[p.plan as keyof typeof PLANS]?.name ?? p.plan,
      p.amount,
      statusEmoji,
      formatDateMsk(p.createdAt)
    ) + "\n";
  }

  await ctx.editMessageText(message.trim(), {
    reply_markup: adminPaymentsBackKeyboard(),
  });
});

// ==================== USERS ====================

// State для хранения ожидания ввода
const awaitingUserSearch = new Set<number>();
const awaitingBroadcastText = new Map<number, string>(); // adminId -> segment
const pendingBroadcast = new Map<number, { segment: string; text: string }>(); // для подтверждения

adminComposer.callbackQuery("admin_users", async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();
  await ctx.editMessageText("👥 Управление пользователями:", {
    reply_markup: adminUsersKeyboard(),
  });
});

adminComposer.callbackQuery("admin_search_user", async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();

  awaitingUserSearch.add(ctx.from.id);

  await ctx.editMessageText(texts.admin.panel.userSearch, {
    reply_markup: adminBackKeyboard(),
  });
});

// Показать карточку юзера
async function showUserCard(ctx: Context, telegramId: bigint) {
  const user = await db.user.findUnique({
    where: { telegramId },
    include: {
      subscription: true,
      referrals: true,
      payments: { where: { status: "confirmed" } },
    },
  });

  if (!user) {
    await ctx.editMessageText(texts.admin.panel.userNotFound, {
      reply_markup: adminUsersKeyboard(),
    });
    return;
  }

  // Получить трафик
  let usedTrafficMB = 0;
  try {
    usedTrafficMB = await remnawave.getUsedTrafficMB(telegramId);
  } catch {
    // ignore
  }

  const status = user.subscription?.status ?? "нет подписки";
  const expiresAt = user.subscription?.expiresAt
    ? formatDateMsk(user.subscription.expiresAt)
    : null;

  const paymentsTotal = user.payments.reduce((sum, p) => sum + p.amount, 0);

  const isBlocked = user.subscription?.status === "cancelled";

  const cardText = texts.admin.panel.userCard({
    username: user.username,
    telegramId: user.telegramId,
    platform: user.platform,
    createdAt: formatDateMsk(user.createdAt),
    status,
    expiresAt,
    usedTrafficMB,
    paymentsCount: user.payments.length,
    paymentsTotal,
    referralsCount: user.referrals.length,
    referralDays: user.referrals.length * pricing.referralBonusDays,
  });

  await ctx.editMessageText(cardText, {
    reply_markup: adminUserCardKeyboard(telegramId, isBlocked),
  });
}

// Обработка dynamic callbacks для юзеров
adminComposer.callbackQuery(/^admin_user_(\d+)$/, async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();

  const match = ctx.callbackQuery.data.match(/^admin_user_(\d+)$/);
  if (!match) return;

  const telegramId = BigInt(match[1]);
  await showUserCard(ctx, telegramId);
});

adminComposer.callbackQuery(/^admin_add_days_(\d+)$/, async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();

  const match = ctx.callbackQuery.data.match(/^admin_add_days_(\d+)$/);
  if (!match) return;

  const telegramId = BigInt(match[1]);

  await ctx.editMessageText(texts.admin.panel.addDaysPrompt, {
    reply_markup: adminAddDaysKeyboard(telegramId),
  });
});

adminComposer.callbackQuery(/^admin_add_days_confirm_(\d+)_(\d+)$/, async (ctx) => {
  if (!isAdmin(ctx)) return;

  const match = ctx.callbackQuery.data.match(/^admin_add_days_confirm_(\d+)_(\d+)$/);
  if (!match) return;

  const telegramId = BigInt(match[1]);
  const days = parseInt(match[2], 10);

  const user = await db.user.findUnique({
    where: { telegramId },
    include: { subscription: true },
  });

  if (!user) {
    await ctx.answerCallbackQuery({ text: texts.admin.panel.toasts.error });
    return;
  }

  const now = new Date();
  let newExpiresAt: Date;

  if (user.subscription && user.subscription.expiresAt > now) {
    newExpiresAt = new Date(user.subscription.expiresAt.getTime() + days * 24 * 60 * 60 * 1000);
  } else {
    newExpiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  }

  // ========== API-FIRST: сначала Remnawave, потом локальная БД ==========
  if (user.rwUuid) {
    try {
      await remnawave.updateUserExpiry(user.rwUuid, newExpiresAt);
      logger.info({ telegramId: telegramId.toString(), rwUuid: user.rwUuid, newExpiresAt }, "Remnawave user expiry updated via admin");
    } catch (apiError) {
      const errorMsg = apiError instanceof Error ? apiError.message : "Unknown error";
      logger.error({ telegramId: telegramId.toString(), error: errorMsg }, "Failed to update Remnawave expiry");

      await ctx.answerCallbackQuery({ text: "❌ Ошибка API" });
      await ctx.editMessageText(
        `❌ Ошибка Remnawave API:\n${errorMsg}\n\nДни НЕ добавлены. Проверьте панель.`,
        { reply_markup: adminBackKeyboard() }
      );
      return;
    }
  }

  // ========== API успех — обновляем локальную БД ==========
  if (user.subscription) {
    await db.subscription.update({
      where: { id: user.subscription.id },
      data: {
        status: "active",
        expiresAt: newExpiresAt,
      },
    });
  } else {
    await db.subscription.create({
      data: {
        userId: user.id,
        status: "active",
        expiresAt: newExpiresAt,
      },
    });
  }

  logger.info(
    { telegramId: telegramId.toString(), days, adminId: ctx.from.id },
    "Admin added days to user"
  );

  await ctx.answerCallbackQuery({ text: texts.admin.panel.toasts.daysAdded });

  await ctx.editMessageText(
    texts.admin.panel.addDaysSuccess(days, formatDateMsk(newExpiresAt)),
    { reply_markup: adminBackKeyboard() }
  );
});

// Первый шаг - показать предупреждение перед блокировкой
adminComposer.callbackQuery(/^admin_block_(\d+)$/, async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();

  const match = ctx.callbackQuery.data.match(/^admin_block_(\d+)$/);
  if (!match) return;

  const telegramId = BigInt(match[1]);

  const user = await db.user.findUnique({
    where: { telegramId },
    select: { username: true },
  });

  // Показываем предупреждение с кнопкой подтверждения
  await ctx.editMessageText(
    `⚠️ *Подтвердите блокировку*\n\n` +
    `Пользователь: ${user?.username ?? "неизвестно"}\n` +
    `ID: \`${telegramId}\`\n\n` +
    `Это действие отключит доступ к сервису.`,
    {
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [
          [{ text: "🚫 Да, заблокировать", callback_data: `admin_block_confirm_${telegramId}` }],
          [{ text: "← Отмена", callback_data: `admin_user_${telegramId}` }],
        ],
      },
    }
  );
});

// Второй шаг - фактическая блокировка после подтверждения
adminComposer.callbackQuery(/^admin_block_confirm_(\d+)$/, async (ctx) => {
  if (!isAdmin(ctx)) return;

  const match = ctx.callbackQuery.data.match(/^admin_block_confirm_(\d+)$/);
  if (!match) return;

  const telegramId = BigInt(match[1]);

  const user = await db.user.findUnique({
    where: { telegramId },
    include: { subscription: true },
  });

  if (!user) {
    await ctx.answerCallbackQuery({ text: texts.admin.panel.toasts.error });
    return;
  }

  // Отключить в Remnawave
  if (user.rwUuid) {
    try {
      await remnawave.disableUser(user.rwUuid);
    } catch (apiError) {
      const errorMsg = apiError instanceof Error ? apiError.message : "Unknown";
      logger.error({ telegramId: telegramId.toString(), rwUuid: user.rwUuid, error: errorMsg }, "Failed to disable user in Remnawave (continuing with local block)");
      // Продолжаем — локальная блокировка всё равно применится
    }
  }

  // Обновить статус подписки
  if (user.subscription) {
    await db.subscription.update({
      where: { id: user.subscription.id },
      data: { status: "cancelled" },
    });
  }

  logger.info(
    { telegramId: telegramId.toString(), adminId: ctx.from.id },
    "Admin blocked user"
  );

  await ctx.answerCallbackQuery({ text: texts.admin.panel.toasts.userBlocked });

  await ctx.editMessageText(
    texts.admin.panel.userBlocked(user.username, telegramId),
    { reply_markup: adminBackKeyboard() }
  );
});

adminComposer.callbackQuery(/^admin_unblock_(\d+)$/, async (ctx) => {
  if (!isAdmin(ctx)) return;

  const match = ctx.callbackQuery.data.match(/^admin_unblock_(\d+)$/);
  if (!match) return;

  const telegramId = BigInt(match[1]);

  const user = await db.user.findUnique({
    where: { telegramId },
    include: { subscription: true },
  });

  if (!user) {
    await ctx.answerCallbackQuery({ text: texts.admin.panel.toasts.error });
    return;
  }

  // Включить в Remnawave
  if (user.rwUuid) {
    try {
      await remnawave.enableUser(user.rwUuid);
    } catch (apiError) {
      const errorMsg = apiError instanceof Error ? apiError.message : "Unknown";
      logger.error({ telegramId: telegramId.toString(), rwUuid: user.rwUuid, error: errorMsg }, "Failed to enable user in Remnawave (continuing with local unblock)");
      // Продолжаем — локальная разблокировка всё равно применится
    }
  }

  // Обновить статус подписки
  if (user.subscription) {
    await db.subscription.update({
      where: { id: user.subscription.id },
      data: { status: "active" },
    });
  }

  logger.info(
    { telegramId: telegramId.toString(), adminId: ctx.from.id },
    "Admin unblocked user"
  );

  await ctx.answerCallbackQuery({ text: texts.admin.panel.toasts.userUnblocked });

  await ctx.editMessageText(
    texts.admin.panel.userUnblocked(user.username, telegramId),
    { reply_markup: adminBackKeyboard() }
  );
});

adminComposer.callbackQuery(/^admin_write_(\d+)$/, async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();

  const match = ctx.callbackQuery.data.match(/^admin_write_(\d+)$/);
  if (!match) return;

  // Просто открываем чат с юзером
  const telegramId = match[1];
  await ctx.reply(`Чтобы написать юзеру, перейди в чат: tg://user?id=${telegramId}`);
});

// ==================== BROADCAST ====================

adminComposer.callbackQuery("admin_broadcast", async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();
  await ctx.editMessageText(texts.admin.panel.broadcast, {
    reply_markup: adminBroadcastKeyboard(),
  });
});

async function getBroadcastSegment(segment: string) {
  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  switch (segment) {
    case "trial":
      return db.user.findMany({
        where: {
          subscription: { status: "trial" },
        },
      });

    case "expired":
      return db.user.findMany({
        where: {
          subscription: {
            OR: [
              { status: "expired" },
              { expiresAt: { lt: now } },
            ],
          },
        },
      });

    case "expiring":
      return db.user.findMany({
        where: {
          subscription: {
            status: "active",
            expiresAt: {
              gte: now,
              lte: sevenDaysFromNow,
            },
          },
        },
      });

    case "active":
      return db.user.findMany({
        where: {
          subscription: {
            status: "active",
            expiresAt: { gt: now },
          },
        },
      });

    case "all":
    default:
      return db.user.findMany();
  }
}

const segmentNames: Record<string, string> = {
  trial: texts.admin.panel.broadcastSegments.trial,
  expired: texts.admin.panel.broadcastSegments.expired,
  expiring: texts.admin.panel.broadcastSegments.expiringSoon,
  active: texts.admin.panel.broadcastSegments.active,
  all: texts.admin.panel.broadcastSegments.all,
};

adminComposer.callbackQuery(/^admin_broadcast_(trial|expired|expiring|active|all)$/, async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();

  const match = ctx.callbackQuery.data.match(/^admin_broadcast_(trial|expired|expiring|active|all)$/);
  if (!match) return;

  const segment = match[1];
  const users = await getBroadcastSegment(segment);

  awaitingBroadcastText.set(ctx.from.id, segment);

  await ctx.editMessageText(
    texts.admin.panel.broadcastConfirm(segmentNames[segment], users.length),
    { reply_markup: adminBackKeyboard() }
  );
});

// Подтверждение отправки broadcast
adminComposer.callbackQuery("admin_broadcast_send_confirm", async (ctx) => {
  if (!isAdmin(ctx)) return;

  const telegramId = ctx.from.id;
  const pending = pendingBroadcast.get(telegramId);

  if (!pending) {
    await ctx.answerCallbackQuery({ text: "⚠️ Рассылка устарела" });
    await ctx.editMessageText("⚠️ Данные рассылки устарели. Начните заново.", {
      reply_markup: adminMainKeyboard(),
    });
    return;
  }

  pendingBroadcast.delete(telegramId);
  await ctx.answerCallbackQuery({ text: "🚀 Отправка..." });

  const users = await getBroadcastSegment(pending.segment);
  const BROADCAST_TIMEOUT_MS = 600000;

  await ctx.editMessageText(`🚀 Рассылка запущена: 0/${users.length}`);

  let sent = 0;
  let errors = 0;
  const startTime = Date.now();

  for (const user of users) {
    if (Date.now() - startTime > BROADCAST_TIMEOUT_MS) {
      logger.warn({ adminId: telegramId, sent, errors, total: users.length }, "Broadcast timeout");
      await ctx.reply(`⚠️ Рассылка прервана по таймауту. Отправлено: ${sent}/${users.length}`);
      break;
    }

    try {
      await bot.api.sendMessage(user.telegramId.toString(), pending.text);
      sent++;

      if (sent % 50 === 0) {
        await ctx.editMessageText(`🚀 Рассылка: ${sent}/${users.length} (ошибок: ${errors})`);
      }

      await new Promise((r) => setTimeout(r, 100));
    } catch {
      errors++;
    }
  }

  logger.info({ adminId: telegramId, segment: pending.segment, sent, errors }, "Broadcast completed");

  await ctx.editMessageText(texts.admin.panel.broadcastComplete(sent, errors), {
    reply_markup: adminMainKeyboard(),
  });
});

// ==================== SYSTEM ====================

adminComposer.callbackQuery("admin_system", async (ctx) => {
  if (!isAdmin(ctx)) return;
  await ctx.answerCallbackQuery();

  // Проверка Remnawave
  const rwHealth = await remnawave.healthCheck();

  // Статистика БД
  const usersTotal = await db.user.count();
  const usersActive = await db.subscription.count({
    where: { status: "active" },
  });

  // Очередь (примерно)
  let queueJobs = 0;
  // Если есть доступ к очереди, можно получить количество задач

  const statusText = texts.admin.panel.systemStatus({
    rwStatus: rwHealth.ok ? "✅ OK" : "❌ Error",
    rwError: rwHealth.error,
    queueJobs,
    usersTotal,
    usersActive,
  });

  await ctx.editMessageText(statusText, {
    reply_markup: adminSystemKeyboard(),
  });
});

// ==================== MESSAGE HANDLER ====================

// Обработка текстовых сообщений для поиска и рассылки
export async function handleAdminMessage(ctx: Context): Promise<boolean> {
  const telegramId = ctx.from?.id;
  if (!telegramId || !isAdmin(ctx)) {
    return false;
  }

  const text = ctx.message?.text;
  if (!text) return false;

  // Поиск юзера
  if (awaitingUserSearch.has(telegramId)) {
    awaitingUserSearch.delete(telegramId);

    let searchTelegramId: bigint | null = null;

    // Попробовать как ID
    if (/^\d+$/.test(text)) {
      searchTelegramId = BigInt(text);
    }
    // Попробовать как username
    else {
      const username = text.replace("@", "");
      const user = await db.user.findFirst({
        where: { username: { equals: username } },
      });
      if (user) {
        searchTelegramId = user.telegramId;
      }
    }

    if (!searchTelegramId) {
      await ctx.reply(texts.admin.panel.userNotFound, {
        reply_markup: adminUsersKeyboard(),
      });
      return true;
    }

    // Показать карточку
    const user = await db.user.findUnique({
      where: { telegramId: searchTelegramId },
      include: {
        subscription: true,
        referrals: true,
        payments: { where: { status: "confirmed" } },
      },
    });

    if (!user) {
      await ctx.reply(texts.admin.panel.userNotFound, {
        reply_markup: adminUsersKeyboard(),
      });
      return true;
    }

    let usedTrafficMB = 0;
    try {
      usedTrafficMB = await remnawave.getUsedTrafficMB(searchTelegramId);
    } catch {
      // ignore
    }

    const status = user.subscription?.status ?? "нет подписки";
    const expiresAt = user.subscription?.expiresAt
      ? formatDateMsk(user.subscription.expiresAt)
      : null;

    const paymentsTotal = user.payments.reduce((sum, p) => sum + p.amount, 0);
    const isBlocked = user.subscription?.status === "cancelled";

    const cardText = texts.admin.panel.userCard({
      username: user.username,
      telegramId: user.telegramId,
      platform: user.platform,
      createdAt: formatDateMsk(user.createdAt),
      status,
      expiresAt,
      usedTrafficMB,
      paymentsCount: user.payments.length,
      paymentsTotal,
      referralsCount: user.referrals.length,
      referralDays: user.referrals.length * pricing.referralBonusDays,
    });

    await ctx.reply(cardText, {
      reply_markup: adminUserCardKeyboard(searchTelegramId, isBlocked),
    });

    return true;
  }

  // Рассылка — шаг 1: получаем текст и показываем preview
  if (awaitingBroadcastText.has(telegramId)) {
    const segment = awaitingBroadcastText.get(telegramId)!;
    awaitingBroadcastText.delete(telegramId);

    const users = await getBroadcastSegment(segment);

    // Лимит на количество получателей
    const MAX_BROADCAST_USERS = 1000;
    if (users.length > MAX_BROADCAST_USERS) {
      await ctx.reply(
        `⚠️ Слишком много получателей (${users.length}). Максимум: ${MAX_BROADCAST_USERS}.\n` +
        `Используйте более узкий сегмент.`,
        { reply_markup: adminMainKeyboard() }
      );
      return true;
    }

    // Сохраняем для подтверждения
    pendingBroadcast.set(telegramId, { segment, text });

    // Показываем preview
    const previewText = text.length > 200 ? text.slice(0, 200) + "..." : text;
    await ctx.reply(
      `📨 *Подтверждение рассылки*\n\n` +
      `Сегмент: ${segmentNames[segment]}\n` +
      `Получателей: ${users.length}\n\n` +
      `Сообщение:\n\`\`\`\n${previewText}\n\`\`\`\n\n` +
      `⚠️ Это действие нельзя отменить!`,
      {
        parse_mode: "Markdown",
        reply_markup: {
          inline_keyboard: [
            [{ text: "✅ Отправить", callback_data: "admin_broadcast_send_confirm" }],
            [{ text: "❌ Отмена", callback_data: "admin_back" }],
          ],
        },
      }
    );

    return true;
  }

  return false;
}
