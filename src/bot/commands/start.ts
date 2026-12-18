import { Context } from "grammy";
import { db } from "../../db.js";
import { texts } from "../../texts/ru.js";
import { logger } from "../../logger.js";
import { startNewUserKeyboard } from "../keyboards/index.js";
import { getMainMenuForUser } from "../../utils/menu.js";

export async function startCommand(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    // Check for referral code in message (ограничение длины 4-32 символа для защиты)
    const messageText = ctx.message?.text ?? "";
    const referralMatch = messageText.match(/\/start\s+ref_(\w{4,32})$/);
    const referralCode = referralMatch ? referralMatch[1] : null;

    // Find or create user
    let user = await db.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
      include: { subscription: true, referredBy: true },
    });

    let isNewUser = false;
    let isReferral = false;

    if (!user) {
      isNewUser = true;
      // New user - create first
      user = await db.user.create({
        data: {
          telegramId: BigInt(telegramId),
          username: ctx.from?.username ?? null,
        },
        include: { subscription: true, referredBy: true },
      });

      logger.info({ telegramId }, "New user created");

      // Handle referral after user creation
      if (referralCode) {
        const referrer = await db.user.findFirst({
          where: { referralCode } as any,
        });

        if (referrer && referrer.id !== user.id) {
          await db.referral.create({
            data: {
              referrerId: referrer.id,
              referredId: user.id,
            },
          });
          isReferral = true;
          logger.info({ telegramId, referralCode, referrerId: referrer.id }, "Referral recorded");
        } else {
          logger.warn({ telegramId, referralCode }, "Invalid referral code");
        }
      }
    } else {
      // Update username if changed
      if (ctx.from?.username && ctx.from.username !== user.username) {
        await db.user.update({
          where: { id: user.id },
          data: { username: ctx.from.username },
        });
      }
    }

    // Для новых пользователей без подписки — специфичная логика (рефералы)
    if (isNewUser || !user.subscription) {
      // Social proof: show user count if enough users
      const userCount = await db.user.count();
      const welcomeText = isReferral
        ? texts.start.welcome.referral
        : texts.start.welcome.new(userCount);

      await ctx.reply(welcomeText, {
        reply_markup: startNewUserKeyboard(),
      });

      logger.info({ telegramId, status: "new", isReferral }, "New user welcome");
    } else {
      // Returning users — используем общую функцию для консистентности
      const { text, keyboard } = await getMainMenuForUser(telegramId);

      await ctx.reply(text, {
        reply_markup: keyboard,
      });

      const status = user.subscription.expiresAt > new Date() ? "active" : "expired";
      logger.info({ telegramId, status }, `Returning user with ${status} subscription`);
    }
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Error in /start");
    await ctx.reply(texts.errors.generic);
  }
}
