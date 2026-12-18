import { Context } from "grammy";
import { db } from "../../db.js";
import { logger } from "../../logger.js";
import { texts } from "../../texts/ru.js";
import { referralMainKeyboard, statusNoSubKeyboard } from "../keyboards/index.js";
import { getBotUsername } from "../index.js";

// invite - Show referral screen
export async function inviteCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    let user = await db.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!user) {
      await ctx.editMessageText(texts.status.none, {
        reply_markup: statusNoSubKeyboard(),
      });
      return;
    }

    // Generate referral code if not exists
    if (!(user as any).referralCode) {
      const referralCode = await generateUniqueReferralCode();
      user = await db.user.update({
        where: { id: user.id },
        data: { referralCode } as any,
      });
    }

    const botUsername = await getBotUsername();
    const referralLink = `https://t.me/${botUsername}?start=ref_${(user as any).referralCode}`;

    // Get referral stats from Referral table
    const invitedCount = await db.referral.count({
      where: { referrerId: user.id },
    });

    const earnedDays = invitedCount * 7; // 7 days per referral

    // Build t.me/share URL for one-tap native Telegram sharing
    const shareText = texts.referral.shareText(referralLink);
    const shareUrl = `https://t.me/share/url?text=${encodeURIComponent(shareText)}`;

    logger.info({ telegramId, action: "invite", data: { invitedCount } }, "Referral screen shown");

    await ctx.editMessageText(texts.referral.main(referralLink, invitedCount, earnedDays), {
      parse_mode: "Markdown",
      reply_markup: referralMainKeyboard(shareUrl),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Invite callback error");
  }
}

// share_referral - Share referral link
export async function shareReferralCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    const user = await db.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    if (!(user as any)?.referralCode) {
      await ctx.answerCallbackQuery({ text: texts.toasts.error });
      return;
    }

    const botUsername = await getBotUsername();
    const referralLink = `https://t.me/${botUsername}?start=ref_${(user as any).referralCode}`;
    const shareText = texts.referral.shareText(referralLink);

    logger.info({ telegramId, action: "share_referral" }, "Referral share requested");

    // Send shareable message
    await ctx.reply(texts.referral.sharePrefix(shareText));
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Share referral callback error");
  }
}

// Generate a simple referral code (random)
function generateReferralCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Generate unique referral code with collision check (retry up to 5 times)
async function generateUniqueReferralCode(): Promise<string> {
  const MAX_RETRIES = 5;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const code = generateReferralCode();

    // Check if code already exists
    const existing = await db.user.findFirst({
      where: { referralCode: code } as any,
      select: { id: true },
    });

    if (!existing) {
      return code;
    }

    logger.warn({ code, attempt }, "Referral code collision, retrying");
  }

  // Fallback: use timestamp-based code (guaranteed unique-ish)
  const timestamp = Date.now().toString(36).toUpperCase();
  return timestamp.slice(-6).padStart(6, "X");
}
