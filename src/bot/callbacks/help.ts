import { Context } from "grammy";
import { logger } from "../../logger.js";
import { texts } from "../../texts/ru.js";
import {
  supportEntryKeyboard,
  helpConnectionKeyboard,
  helpPasteIosKeyboard,
  helpPasteAndroidKeyboard,
  helpDownloadIosKeyboard,
  helpDownloadAndroidKeyboard,
  helpMainKeyboard,
  supportConfirmationKeyboard,
} from "../keyboards/index.js";
import { getUserPlatform } from "./trial.js";
import { setAwaitingSupport } from "../support-state.js";

// support - Support entry point
export async function supportCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "support" }, "Support entry");

    await ctx.editMessageText(texts.help.support.entry, {
      reply_markup: supportEntryKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Support callback error");
  }
}

// how_it_works - Explain service
export async function howItWorksCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "how_it_works" }, "How it works requested");

    await ctx.editMessageText(texts.start.howItWorks, {
      reply_markup: helpMainKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "How it works callback error");
  }
}

// help_connection - Connection help
export async function helpConnectionCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "help_connection" }, "Connection help requested");

    await ctx.editMessageText(texts.trial.helpConnection, {
      reply_markup: helpConnectionKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Help connection callback error");
  }
}

// help_download - Can't download app
export async function helpDownloadCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    const platform = await getUserPlatform(BigInt(telegramId));

    logger.info({ telegramId, action: "help_download", data: { platform } }, "Download help requested");

    if (platform === "ios") {
      await ctx.editMessageText(texts.trial.cantDownloadIos, {
        reply_markup: helpDownloadIosKeyboard(),
      });
    } else {
      // Default to Android
      await ctx.editMessageText(texts.trial.cantDownloadAndroid, {
        reply_markup: helpDownloadAndroidKeyboard(),
      });
    }
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Help download callback error");
  }
}

// help_paste - Don't know where to paste link
export async function helpPasteCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    const platform = await getUserPlatform(BigInt(telegramId));

    logger.info({ telegramId, action: "help_paste", data: { platform } }, "Paste help requested");

    if (platform === "ios") {
      await ctx.editMessageText(texts.trial.instructions.iosDetailed, {
        reply_markup: helpPasteIosKeyboard(),
      });
    } else {
      // Default to Android
      await ctx.editMessageText(texts.trial.instructions.androidDetailed, {
        reply_markup: helpPasteAndroidKeyboard(),
      });
    }
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Help paste callback error");
  }
}

// help_connect - Press connect but doesn't work
export async function helpConnectCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "help_connect" }, "Connect help requested");

    // Generic troubleshooting
    await ctx.editMessageText(texts.help.connect, {
      reply_markup: supportConfirmationKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Help connect callback error");
  }
}

// help_payment - Payment question
export async function helpPaymentCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "help_payment" }, "Payment help requested");

    await ctx.editMessageText(texts.help.payment, {
      reply_markup: supportConfirmationKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Help payment callback error");
  }
}

// help_slow - Slow connection
export async function helpSlowCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "help_slow" }, "Slow connection help requested");

    await ctx.editMessageText(texts.help.slow, {
      reply_markup: supportConfirmationKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Help slow callback error");
  }
}

// help_sbp - Can't transfer via SBP
export async function helpSbpCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "help_sbp" }, "SBP help requested");

    await ctx.editMessageText(texts.help.sbp, {
      reply_markup: supportConfirmationKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Help SBP callback error");
  }
}

// payment_not_confirmed - Transferred but no confirmation
export async function paymentNotConfirmedCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "payment_not_confirmed" }, "Payment not confirmed help");

    await ctx.editMessageText(texts.help.notConfirmed, {
      reply_markup: supportConfirmationKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Payment not confirmed callback error");
  }
}

// support_freetext - Free text support
export async function supportFreetextCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "support_freetext" }, "Free text support requested");

    await ctx.editMessageText(texts.help.support.freeText, {
      reply_markup: supportConfirmationKeyboard(),
    });

    const chatId = ctx.chat?.id;
    if (chatId) {
      setAwaitingSupport(telegramId, chatId);
    }
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Support freetext callback error");
  }
}
