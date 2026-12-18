import { Context } from "grammy";
import { db } from "../../db.js";
import { logger } from "../../logger.js";
import { texts } from "../../texts/ru.js";
import {
  statusTrialKeyboard,
  statusActiveKeyboard,
  statusExpiredKeyboard,
  statusNoSubKeyboard,
  paymentPricingKeyboard,
} from "../keyboards/index.js";
import { formatDateMsk, getTimeLeft } from "../../utils/date.js";
import { remnawave } from "../../remnawave/client.js";
import { verifySubscriptionWithPanel } from "../../utils/sync.js";

// status - Show user status
export async function statusCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    // Verify subscription with Remnawave before showing status
    const isValid = await verifySubscriptionWithPanel(BigInt(telegramId));

    const user = await db.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
      include: { subscription: true },
    });

    logger.info({ telegramId, action: "status" }, "Status requested");

    if (!user?.subscription) {
      await ctx.editMessageText(texts.status.none, {
        reply_markup: statusNoSubKeyboard(),
      });
      return;
    }

    const now = new Date();
    const { expiresAt, status } = user.subscription;

    // Expired (including freshly synced from panel deletion)
    if (expiresAt <= now) {
      const expiredAt = formatDateMsk(expiresAt);
      await ctx.editMessageText(texts.status.expired(expiredAt), {
        reply_markup: statusExpiredKeyboard(),
      });
      return;
    }

    const { daysLeft, hoursLeft } = getTimeLeft(expiresAt);
    const expiresAtStr = formatDateMsk(expiresAt);
    const { usedMB, limitMB } = await remnawave.getTrafficInfo(BigInt(telegramId));

    if (status === "trial") {
      // Check if trial traffic limit exhausted
      if (limitMB > 0 && usedMB >= limitMB) {
        await ctx.editMessageText(texts.status.trafficLimitReached, {
          reply_markup: paymentPricingKeyboard(),
        });
        return;
      }

      await ctx.editMessageText(texts.status.trial(daysLeft, hoursLeft, expiresAtStr, usedMB, limitMB), {
        reply_markup: statusTrialKeyboard(),
      });
    } else {
      await ctx.editMessageText(texts.status.active(daysLeft, expiresAtStr, usedMB, limitMB), {
        reply_markup: statusActiveKeyboard(),
      });
    }
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Status callback error");
    await ctx.answerCallbackQuery({ text: texts.toasts.error });
  }
}
