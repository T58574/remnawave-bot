import { Context } from "grammy";
import { InlineKeyboard } from "grammy";
import { logger } from "../../logger.js";
import { texts } from "../../texts/ru.js";
import {
  ahaIssueKeyboard,
  supportConfirmationKeyboard,
  statusTrialKeyboard,
} from "../keyboards/index.js";
import { scheduleReminder } from "../../queue/reminder.js";

// Simple "back to menu" keyboard for confirmations
const backToMenuKeyboard = () =>
  new InlineKeyboard().text(texts.buttons.backToMenu, "back_to_start");

// aha_works - User confirms everything works
export async function ahaWorksCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery({ text: texts.toasts.great });

    logger.info({ telegramId, action: "aha_works" }, "User confirmed everything works");

    await ctx.editMessageText(texts.funnel.ahaWorks, {
      reply_markup: statusTrialKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Aha works callback error");
  }
}

// aha_issue - Something wrong
export async function ahaIssueCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "aha_issue" }, "User reported issue");

    await ctx.editMessageText(texts.funnel.ahaIssue, {
      reply_markup: ahaIssueKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Aha issue callback error");
  }
}

// aha_later - Haven't tried yet
export async function ahaLaterCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery({ text: texts.toasts.remindLater });

    logger.info({ telegramId, action: "aha_later" }, "User will try later");

    const chatId = ctx.chat?.id;
    if (chatId) {
      await scheduleReminder(telegramId, chatId, "remind_2h");
    }

    await ctx.editMessageText(texts.funnel.remindLater2h, {
      reply_markup: backToMenuKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Aha later callback error");
  }
}

// remind_later_6h - Remind in 6 hours (from soft deadline)
export async function remindLater6hCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery({ text: texts.toasts.remind6h });

    logger.info({ telegramId, action: "remind_later_6h" }, "User requested reminder in 6h");

    const chatId = ctx.chat?.id;
    if (chatId) {
      await scheduleReminder(telegramId, chatId, "remind_6h");
    }

    await ctx.editMessageText(texts.funnel.remindLater6h, {
      reply_markup: backToMenuKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Remind later 6h callback error");
  }
}

// issue_instagram - Instagram doesn't work
export async function issueInstagramCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "issue_instagram" }, "Instagram issue reported");

    await ctx.editMessageText(texts.issues.instagram, {
      reply_markup: supportConfirmationKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Issue Instagram callback error");
  }
}

// issue_slow - Works but slow
export async function issueSlowCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "issue_slow" }, "Slow connection reported");

    await ctx.editMessageText(texts.help.slow, {
      reply_markup: supportConfirmationKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Issue slow callback error");
  }
}
