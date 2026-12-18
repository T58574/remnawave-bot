import { Context } from "grammy";
import { db } from "../../db.js";
import { config, pricing } from "../../config.js";
import { logger } from "../../logger.js";
import { texts } from "../../texts/ru.js";
import { isAdmin } from "../commands/admin.js";
import {
  subscriptionOfferKeyboard,
  paymentConfirmationKeyboard,
  paymentSuccessKeyboard,
  paymentIssueKeyboard,
  alreadyHasSubscriptionKeyboard,
  adminPaymentKeyboard,
  yookassaPaymentKeyboard,
  paymentMethodSbpOnlyKeyboard,
} from "../keyboards/index.js";
import { formatDateMsk } from "../../utils/date.js";
import { bot } from "../index.js";
import { yookassa } from "../../yookassa/client.js";
import { activateSubscription } from "../../yookassa/activator.js";

// Single plan config
export const PLAN = {
  key: "month",
  name: `${pricing.plan.name} 1 месяц`,
  amount: pricing.plan.month,
  days: 30,
  deviceLimit: pricing.plan.deviceLimit,
  trafficLimitGB: pricing.plan.trafficLimitGB,
} as const;

// PLANS dict for backward compatibility with activator
export const PLANS = {
  month: PLAN,
  // Legacy aliases (all point to the same plan)
  start_month: PLAN,
  start_quarter: PLAN,
  plus_month: PLAN,
  plus_quarter: PLAN,
  vip_month: PLAN,
  vip_quarter: PLAN,
  luxury_month: PLAN,
  luxury_quarter: PLAN,
  month_discount: {
    ...PLAN,
    name: `${pricing.plan.name} 1 месяц (скидка)`,
    amount: pricing.monthWithDiscount,
  },
} as const;

export type PlanType = keyof typeof PLANS;

// buy_subscription / pay — Show plan and pay button (single step)
export async function buySubscriptionCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    const user = await db.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
      include: { subscription: true },
    });

    // Check if user has active paid subscription
    if (user?.subscription) {
      const now = new Date();
      if (user.subscription.expiresAt > now && user.subscription.status === "active") {
        const expiresAt = formatDateMsk(user.subscription.expiresAt);
        await ctx.editMessageText(texts.errors.alreadyHasSubscription(expiresAt), {
          reply_markup: alreadyHasSubscriptionKeyboard(),
        });
        return;
      }
    }

    // Save pending payment
    await db.user.update({
      where: { telegramId: BigInt(telegramId) },
      data: {
        pendingPaymentPlan: PLAN.key,
        pendingPaymentAmount: PLAN.amount,
      },
    });

    logger.info({ telegramId, action: "buy_subscription" }, "Subscription offer shown");

    await ctx.editMessageText(texts.payment.subscriptionOffer, {
      reply_markup: subscriptionOfferKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Buy subscription callback error");
  }
}

// pay - Redirect to buy_subscription
export async function payCallback(ctx: Context) {
  return buySubscriptionCallback(ctx);
}

// pay_month_discount - Discounted month
export async function payMonthDiscountCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    const discountPlan = PLANS.month_discount;

    await db.user.update({
      where: { telegramId: BigInt(telegramId) },
      data: {
        pendingPaymentPlan: "month_discount",
        pendingPaymentAmount: discountPlan.amount,
      },
    });

    logger.info({ telegramId, action: "pay_month_discount" }, "Discount plan selected");

    await ctx.editMessageText(texts.payment.paymentMethodSelection(discountPlan.name, discountPlan.amount), {
      reply_markup: subscriptionOfferKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Pay month discount callback error");
  }
}

// pay_yookassa - Create YooKassa payment
export async function payYooKassaCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    const user = await db.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    const plan = user?.pendingPaymentPlan as PlanType;
    if (!plan) {
      await ctx.answerCallbackQuery({ text: texts.toasts.error });
      return;
    }

    const planConfig = PLANS[plan] ?? PLAN;
    const idempotencyKey = `${telegramId}_${plan}_${Date.now()}`;

    const botUsername = ctx.me?.username ?? "your_bot";

    const result = await yookassa.createPayment(
      {
        amount: planConfig.amount,
        plan,
        telegramId: BigInt(telegramId),
        description: `Подписка ${planConfig.name}`,
        returnUrl: `https://t.me/${botUsername}`,
      },
      idempotencyKey
    );

    await db.yooKassaPayment.create({
      data: {
        paymentId: result.paymentId,
        userId: user!.id,
        amount: planConfig.amount,
        plan,
        status: "pending",
        idempotencyKey,
        confirmationUrl: result.confirmationUrl,
      },
    });

    await ctx.answerCallbackQuery();

    if (result.confirmationUrl) {
      await ctx.editMessageText(texts.payment.yookassaRedirect, {
        reply_markup: yookassaPaymentKeyboard(result.confirmationUrl),
      });
    } else {
      logger.warn({ telegramId, paymentId: result.paymentId }, "No confirmation URL from YooKassa");
      await ctx.editMessageText(texts.errors.yookassaUnavailable, {
        reply_markup: paymentMethodSbpOnlyKeyboard(),
      });
    }

    logger.info(
      { telegramId, paymentId: result.paymentId, plan, amount: planConfig.amount },
      "YooKassa payment initiated"
    );
  } catch (error) {
    logger.error(
      { telegramId, error: (error as Error).message },
      "Failed to create YooKassa payment"
    );
    await ctx.answerCallbackQuery({ text: texts.toasts.error });
    await ctx.editMessageText(texts.errors.yookassaUnavailable, {
      reply_markup: paymentMethodSbpOnlyKeyboard(),
    });
  }
}

// pay_sbp - SBP disabled
export async function paySbpCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();
    logger.info({ telegramId, action: "sbp_disabled" }, "SBP payment attempted but disabled");
    await ctx.editMessageText(texts.errors.sbpDisabled, {
      reply_markup: subscriptionOfferKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Pay SBP callback error");
  }
}

// check_yookassa_payment - Manual payment status check
export async function checkYooKassaPaymentCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    const pendingPayment = await db.yooKassaPayment.findFirst({
      where: {
        user: { telegramId: BigInt(telegramId) },
        status: "pending",
      },
      orderBy: { createdAt: "desc" },
    });

    if (!pendingPayment) {
      await ctx.answerCallbackQuery({ text: "Платёж не найден" });
      return;
    }

    const status = await yookassa.getPaymentStatus(pendingPayment.paymentId);

    if (status.status === "succeeded") {
      await ctx.answerCallbackQuery({ text: "✅ Оплата найдена! Активируем..." });
    } else if (status.status === "pending") {
      await ctx.answerCallbackQuery({ text: "⏳ Оплата ещё не поступила" });
    } else {
      await ctx.answerCallbackQuery({ text: "❌ Платёж отменён" });
    }
  } catch (error) {
    logger.error(
      { telegramId, error: (error as Error).message },
      "Failed to check YooKassa payment status"
    );
    await ctx.answerCallbackQuery({ text: texts.toasts.error });
  }
}

// cancel_yookassa_payment - Cancel and go back
export async function cancelYooKassaPaymentCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    await db.user.update({
      where: { telegramId: BigInt(telegramId) },
      data: {
        pendingPaymentPlan: null,
        pendingPaymentAmount: null,
      },
    });

    logger.info({ telegramId, action: "cancel_yookassa_payment" }, "YooKassa payment canceled by user");

    await ctx.editMessageText(texts.payment.subscriptionOffer, {
      reply_markup: subscriptionOfferKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Cancel YooKassa payment callback error");
  }
}

// payment_confirm - User confirms payment
export async function paymentConfirmCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    const user = await db.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user?.pendingPaymentPlan) {
      await ctx.editMessageText(texts.errors.generic);
      return;
    }

    const planConfig = PLANS[user.pendingPaymentPlan as PlanType] ?? PLAN;

    logger.info({ telegramId, action: "payment_confirm", data: { plan: user.pendingPaymentPlan } }, "Payment confirmed by user");

    await ctx.editMessageText(texts.payment.confirmationRequest, {
      reply_markup: paymentConfirmationKeyboard(),
    });

    if (config.ADMIN_TELEGRAM_ID) {
      try {
        await bot.api.sendMessage(
          config.ADMIN_TELEGRAM_ID.toString(),
          texts.admin.newPayment(ctx.from?.username ?? null, telegramId, planConfig.name, planConfig.amount),
          { reply_markup: adminPaymentKeyboard(telegramId, planConfig.days) }
        );
      } catch (adminError) {
        logger.error({ error: (adminError as Error).message }, "Failed to notify admin");
      }
    }
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Payment confirm callback error");
  }
}

// payment_issue - Payment problem
export async function paymentIssueCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();
    logger.info({ telegramId, action: "payment_issue" }, "Payment issue reported");
    await ctx.editMessageText(texts.payment.issue, {
      reply_markup: paymentIssueKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Payment issue callback error");
  }
}

// Validate callback data for admin payment operations
function parseAdminPaymentCallback(data: string): { telegramId: bigint; days?: number } | null {
  const parts = data.split("_");
  if (parts.length < 4) return null;

  const telegramIdStr = parts[3];
  if (!/^\d{1,20}$/.test(telegramIdStr)) return null;

  try {
    const telegramId = BigInt(telegramIdStr);

    if (parts.length >= 5 && parts[1] === "confirm") {
      const daysStr = parts[4];
      if (!/^\d{1,4}$/.test(daysStr)) return null;
      const days = parseInt(daysStr, 10);
      if (isNaN(days) || days <= 0 || days > 3650) return null;
      return { telegramId, days };
    }

    return { telegramId };
  } catch {
    return null;
  }
}

// Admin: confirm payment
export async function adminConfirmPaymentCallback(ctx: Context) {
  if (!isAdmin(ctx)) {
    logger.warn({ telegramId: ctx.from?.id }, "Unauthorized admin_confirm_payment attempt");
    return;
  }

  const callbackData = ctx.callbackQuery?.data;
  if (!callbackData) return;

  try {
    const parsed = parseAdminPaymentCallback(callbackData);
    if (!parsed || parsed.days === undefined) {
      logger.warn({ callbackData }, "Invalid admin confirm payment callback data");
      await ctx.answerCallbackQuery({ text: texts.toasts.error });
      return;
    }

    const userTelegramId = parsed.telegramId;

    const user = await db.user.findUnique({
      where: { telegramId: userTelegramId },
      include: {
        subscription: true,
        payments: { where: { status: "confirmed" } },
      },
    });

    if (!user) {
      await ctx.answerCallbackQuery({ text: texts.toasts.error });
      await ctx.editMessageText(texts.admin.userNotFound);
      return;
    }

    if (!user.pendingPaymentPlan) {
      logger.warn({ telegramId: userTelegramId.toString() }, "Payment already processed (race condition prevented)");
      await ctx.answerCallbackQuery({ text: "⚠️ Платёж уже обработан" });
      await ctx.editMessageText("⚠️ Этот платёж уже был обработан ранее.");
      return;
    }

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
      plan: user.pendingPaymentPlan,
      paymentAmount: user.pendingPaymentAmount ?? 0,
      paymentMethod: "sbp",
    });

    if (!result.success) {
      logger.error({ telegramId: userTelegramId, error: result.error }, "Remnawave API error, payment NOT confirmed");
      await ctx.answerCallbackQuery({ text: "❌ Ошибка API" });
      await ctx.editMessageText(
        `❌ Ошибка Remnawave API:\n${result.error}\n\nПлатёж НЕ подтверждён. Попробуйте позже или проверьте панель.`
      );
      return;
    }

    await ctx.answerCallbackQuery({ text: texts.toasts.confirmed });

    logger.info({ telegramId: userTelegramId, action: "admin_confirm_payment", rwUuid: result.rwUuid }, "Payment confirmed by admin");

    await bot.api.sendMessage(
      userTelegramId.toString(),
      texts.payment.success(result.expiresAtStr),
      { reply_markup: paymentSuccessKeyboard() }
    );

    await ctx.editMessageText(texts.admin.paymentConfirmed(user.username, userTelegramId, result.expiresAtStr));
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message }, "Admin confirm payment error");
    await ctx.answerCallbackQuery({ text: texts.toasts.error });
  }
}

// Admin: reject payment
export async function adminRejectPaymentCallback(ctx: Context) {
  if (!isAdmin(ctx)) {
    logger.warn({ telegramId: ctx.from?.id }, "Unauthorized admin_reject_payment attempt");
    return;
  }

  const callbackData = ctx.callbackQuery?.data;
  if (!callbackData) return;

  try {
    const parsed = parseAdminPaymentCallback(callbackData);
    if (!parsed) {
      logger.warn({ callbackData }, "Invalid admin reject payment callback data");
      await ctx.answerCallbackQuery({ text: texts.toasts.error });
      return;
    }

    await ctx.answerCallbackQuery({ text: texts.toasts.rejected });

    const userTelegramId = parsed.telegramId;

    const user = await db.user.findUnique({
      where: { telegramId: userTelegramId },
    });

    if (user) {
      const pendingPlan = user.pendingPaymentPlan;
      const pendingAmount = user.pendingPaymentAmount;
      if (pendingPlan && pendingAmount) {
        await db.payment.create({
          data: {
            userId: user.id,
            amount: pendingAmount,
            plan: pendingPlan,
            status: "rejected",
          },
        });
      }

      await db.user.update({
        where: { id: user.id },
        data: {
          pendingPaymentPlan: null,
          pendingPaymentAmount: null,
        },
      });
    }

    logger.info({ telegramId: userTelegramId, action: "admin_reject_payment" }, "Payment rejected by admin");

    await bot.api.sendMessage(
      userTelegramId.toString(),
      texts.admin.rejectionNotice
    );

    await ctx.editMessageText(texts.admin.paymentRejected(user?.username ?? null, userTelegramId));
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message }, "Admin reject payment error");
  }
}
