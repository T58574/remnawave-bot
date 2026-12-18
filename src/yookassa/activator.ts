import { db } from "../db.js";
import { logger } from "../logger.js";
import { pricing } from "../config.js";
import { remnawave, RemnawaveApiError } from "../remnawave/client.js";
import { PLANS, PlanType } from "../bot/callbacks/payment.js";
import { formatDateMsk } from "../utils/date.js";
import { queuePendingSync, logAbuseAttempt } from "../utils/pendingSync.js";
import { bot } from "../bot/index.js";
import { texts } from "../texts/ru.js";

export interface ActivateSubscriptionParams {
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
    confirmedPaymentsCount: number;
  };
  plan: string;
  paymentAmount: number;
  paymentMethod?: string; // "yookassa" | "sbp" | undefined
}

export interface ActivationResult {
  success: boolean;
  expiresAt: Date;
  expiresAtStr: string;
  rwUuid: string | null;
  isReferredUser: boolean;
  error?: string;
}

/**
 * Shared subscription activation logic.
 * Used by both YooKassa poller and admin manual confirmation.
 * Handles bonuses, Remnawave sync, DB updates, and payment records.
 */
export async function activateSubscription(
  params: ActivateSubscriptionParams
): Promise<ActivationResult> {
  const { user, plan, paymentAmount, paymentMethod } = params;
  const planConfig = PLANS[plan as PlanType];

  if (!planConfig) {
    return {
      success: false,
      expiresAt: new Date(),
      expiresAtStr: "",
      rwUuid: user.rwUuid,
      isReferredUser: false,
      error: `Unknown plan: ${plan}`,
    };
  }

  let days = planConfig.days;
  const deviceLimit = "deviceLimit" in planConfig ? planConfig.deviceLimit : undefined;
  const trafficLimitGB = "trafficLimitGB" in planConfig ? planConfig.trafficLimitGB : undefined;

  // Check for first purchase bonus
  const isFirstPurchaseWithoutTrial =
    user.confirmedPaymentsCount === 0 && user.subscription?.status !== "trial";

  if (isFirstPurchaseWithoutTrial) {
    days += pricing.firstPurchaseBonusDays;
    logger.info(
      { telegramId: user.telegramId.toString(), bonusDays: pricing.firstPurchaseBonusDays },
      "First purchase bonus applied"
    );
  }

  // Check for referral bonus (referred user gets +7 days)
  const referral = await db.referral.findUnique({
    where: { referredId: user.id },
  });
  const isReferredUser = referral !== null && user.confirmedPaymentsCount === 0;

  if (isReferredUser) {
    days += pricing.referralBonusDays;
    logger.info(
      { telegramId: user.telegramId.toString(), bonusDays: pricing.referralBonusDays },
      "Referral friend bonus applied"
    );
  }

  // Calculate new expiry date
  const now = new Date();
  let newExpiresAt: Date;

  if (user.subscription && user.subscription.expiresAt > now) {
    newExpiresAt = new Date(user.subscription.expiresAt.getTime() + days * 24 * 60 * 60 * 1000);
  } else {
    newExpiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  }

  // Sync with Remnawave
  let rwUuid = user.rwUuid;
  let subscriptionUrl = user.subscriptionUrl;

  try {
    if (rwUuid) {
      try {
        await remnawave.updateUserExpiry(rwUuid, newExpiresAt);
        if (deviceLimit) {
          await remnawave.updateUserDeviceLimit(rwUuid, deviceLimit);
        }
        // Update traffic limit (e.g. trial 10GB → start 150GB, or unlimited for plus)
        if (trafficLimitGB !== undefined) {
          const limitBytes = trafficLimitGB === null ? 0 : trafficLimitGB * 1024 * 1024 * 1024;
          const isUpgradeFromTrial = user.subscription?.status === "trial";
          await remnawave.updateUserTrafficLimit(rwUuid, limitBytes, isUpgradeFromTrial);
        }
        logger.info(
          { telegramId: user.telegramId.toString(), rwUuid, newExpiresAt, deviceLimit, trafficLimitGB },
          "Remnawave user updated"
        );
      } catch (apiError) {
        if (apiError instanceof RemnawaveApiError && apiError.statusCode === 404) {
          logger.warn(
            { telegramId: user.telegramId.toString(), rwUuid },
            "User not found in Remnawave, recreating"
          );
          const trafficLimitBytes = trafficLimitGB === null ? undefined : trafficLimitGB !== undefined ? trafficLimitGB * 1024 * 1024 * 1024 : undefined;
          const rwUser = await remnawave.createUser({
            username: `tg_${user.telegramId}`,
            telegramId: user.telegramId,
            expireAt: newExpiresAt,
            trafficLimitBytes,
            deviceLimit,
          });
          rwUuid = rwUser.uuid;
          subscriptionUrl = rwUser.subscriptionUrl;
          logger.info(
            { telegramId: user.telegramId.toString(), rwUuid, deviceLimit, trafficLimitGB },
            "User recreated in Remnawave"
          );
        } else {
          throw apiError;
        }
      }
    } else {
      logger.info({ telegramId: user.telegramId.toString() }, "No rwUuid, creating user in Remnawave");
      const trafficLimitBytes = trafficLimitGB === null ? undefined : trafficLimitGB !== undefined ? trafficLimitGB * 1024 * 1024 * 1024 : undefined;
      const rwUser = await remnawave.createUser({
        username: `tg_${user.telegramId}`,
        telegramId: user.telegramId,
        expireAt: newExpiresAt,
        trafficLimitBytes,
        deviceLimit,
      });
      rwUuid = rwUser.uuid;
      subscriptionUrl = rwUser.subscriptionUrl;
      logger.info(
        { telegramId: user.telegramId.toString(), rwUuid, deviceLimit, trafficLimitGB },
        "User created in Remnawave"
      );
    }
  } catch (apiError) {
    const errorMsg = apiError instanceof Error ? apiError.message : "Unknown error";
    logger.error(
      { telegramId: user.telegramId.toString(), error: errorMsg },
      "Remnawave API error during subscription activation"
    );

    return {
      success: false,
      expiresAt: newExpiresAt,
      expiresAtStr: formatDateMsk(newExpiresAt),
      rwUuid,
      isReferredUser,
      error: errorMsg,
    };
  }

  // Update local DB
  if (rwUuid !== user.rwUuid || subscriptionUrl !== user.subscriptionUrl) {
    await db.user.update({
      where: { id: user.id },
      data: { rwUuid, subscriptionUrl },
    });
  }

  // Update subscription (reset traffic notification flags on renewal)
  if (user.subscription) {
    await db.subscription.update({
      where: { id: user.subscription.id },
      data: {
        status: "active",
        expiresAt: newExpiresAt,
        trafficWarningAt: null,
        trafficExhaustedAt: null,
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

  // Create payment record
  const dateKey = now.toISOString().slice(0, 10).replace(/-/g, "");
  const methodSuffix = paymentMethod ? `_${paymentMethod}` : "";
  const idempotencyKey = `${user.telegramId}_${plan}_${dateKey}${methodSuffix}`;

  const existingPayment = await db.payment.findFirst({
    where: { idempotencyKey },
  });

  if (!existingPayment) {
    await db.payment.create({
      data: {
        userId: user.id,
        amount: paymentAmount,
        plan,
        status: "confirmed",
        paymentMethod: paymentMethod ?? undefined,
        idempotencyKey,
        confirmedAt: now,
      },
    });
  }

  // Clear pending payment
  await db.user.update({
    where: { id: user.id },
    data: {
      pendingPaymentPlan: null,
      pendingPaymentAmount: null,
    },
  });

  // Process referral bonus for referrer (async, non-blocking)
  if (isReferredUser && referral) {
    processReferralBonusForReferrer(user.id, user.telegramId, rwUuid, user.username).catch(
      (err) => {
        logger.error({ error: (err as Error).message }, "Referral bonus error");
      }
    );
  }

  return {
    success: true,
    expiresAt: newExpiresAt,
    expiresAtStr: formatDateMsk(newExpiresAt),
    rwUuid,
    isReferredUser,
  };
}

/**
 * Process referral bonus for the referrer when their referred user pays.
 * Shared between YooKassa and admin confirmation flows.
 */
async function processReferralBonusForReferrer(
  userId: number,
  userTelegramId: bigint,
  userRwUuid: string | null,
  username: string | null
): Promise<void> {
  const referral = await db.referral.findUnique({
    where: { referredId: userId },
    include: {
      referrer: {
        include: { subscription: true },
      },
    },
  });

  if (!referral) return;

  const referrer = referral.referrer;
  const bonusDays = pricing.referralBonusDays;

  // Anti-abuse check
  if (userRwUuid && referrer.rwUuid) {
    const abuseCheck = await remnawave.checkReferralAbuse(referrer.rwUuid, userRwUuid);
    if (abuseCheck.isSuspicious) {
      logger.warn(
        {
          referrerTelegramId: referrer.telegramId.toString(),
          referredTelegramId: userTelegramId.toString(),
          reason: abuseCheck.reason,
        },
        "REFERRAL ABUSE DETECTED: bonus blocked"
      );

      await logAbuseAttempt(referrer.id, userId, abuseCheck.reason ?? "shared_hwid", {
        sharedHwids: abuseCheck.sharedHwids,
        details: abuseCheck.details,
      });

      return;
    }
  }

  // Calculate new expiry date for referrer
  const referrerNow = new Date();
  let referrerNewExpiresAt: Date;

  if (referrer.subscription && referrer.subscription.expiresAt > referrerNow) {
    referrerNewExpiresAt = new Date(
      referrer.subscription.expiresAt.getTime() + bonusDays * 24 * 60 * 60 * 1000
    );
  } else {
    referrerNewExpiresAt = new Date(referrerNow.getTime() + bonusDays * 24 * 60 * 60 * 1000);
  }

  // Sync with Remnawave
  let rwSyncSuccess = false;
  if (referrer.rwUuid) {
    try {
      await remnawave.updateUserExpiry(referrer.rwUuid, referrerNewExpiresAt);
      rwSyncSuccess = true;
      logger.info(
        { referrerTelegramId: referrer.telegramId.toString(), rwUuid: referrer.rwUuid, bonusDays },
        "Referrer expiry updated in Remnawave"
      );
    } catch (rwError) {
      logger.warn(
        { referrerTelegramId: referrer.telegramId.toString(), error: (rwError as Error).message },
        "Failed to update referrer in Remnawave, queueing for retry"
      );

      await queuePendingSync("referral_bonus", referrer.rwUuid, {
        bonusDays,
        referrerTelegramId: referrer.telegramId.toString(),
        referredTelegramId: userTelegramId.toString(),
        currentExpiresAt: referrer.subscription?.expiresAt?.toISOString(),
      });
    }
  }

  // Update local DB only if API sync succeeded or no rwUuid
  if (rwSyncSuccess || !referrer.rwUuid) {
    if (referrer.subscription) {
      await db.subscription.update({
        where: { id: referrer.subscription.id },
        data: {
          expiresAt: referrerNewExpiresAt,
          status: "active",
        },
      });
    } else {
      await db.subscription.create({
        data: {
          userId: referrer.id,
          status: "active",
          expiresAt: referrerNewExpiresAt,
        },
      });
    }

    // Notify referrer
    const referrerExpiresAtStr = formatDateMsk(referrerNewExpiresAt);
    try {
      await bot.api.sendMessage(
        referrer.telegramId.toString(),
        texts.referral.reward(username ?? "друг", referrerExpiresAtStr)
      );
      logger.info(
        { referrerTelegramId: referrer.telegramId.toString(), bonusDays },
        "Referral bonus applied and notification sent"
      );
    } catch (notifyError) {
      logger.warn(
        { referrerTelegramId: referrer.telegramId.toString(), error: (notifyError as Error).message },
        "Failed to notify referrer about bonus"
      );
    }
  }
}
