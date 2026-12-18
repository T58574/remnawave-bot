import { Context } from "grammy";
import { logger } from "../../logger.js";
import { texts } from "../../texts/ru.js";
import { getMainMenuForUser } from "../../utils/menu.js";

// back_to_start - Return to start screen
export async function backToStartCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "back_to_start" }, "Back to start");

    // Получаем актуальное меню на основе состояния пользователя
    const { text, keyboard } = await getMainMenuForUser(telegramId);

    await ctx.editMessageText(text, {
      reply_markup: keyboard,
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Back to start callback error");
  }
}

// retry_last_action - Retry last action (generic)
export async function retryLastActionCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery({ text: texts.toasts.tryAgain });

    logger.info({ telegramId, action: "retry_last_action" }, "Retry requested");

    // Получаем актуальное меню на основе состояния пользователя
    const { text, keyboard } = await getMainMenuForUser(telegramId);

    await ctx.editMessageText(text, {
      reply_markup: keyboard,
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Retry callback error");
  }
}
