import { Bot } from "grammy";
import { config } from "../config.js";
import { logger } from "../logger.js";
import { startCommand } from "./commands/start.js";
import { adminCommand } from "./commands/admin.js";
import { callbackComposer } from "./callbacks/index.js";
import { adminComposer, handleAdminMessage } from "./callbacks/admin/index.js";
import { isAwaitingSupport, clearAwaitingSupport } from "./support-state.js";
import { texts } from "../texts/ru.js";
import { supportConfirmationKeyboard } from "./keyboards/index.js";
import { rateLimitMiddleware } from "./middleware/rate-limit.js";

export const bot = new Bot(config.BOT_TOKEN);

// Кэш для bot username (lazy init при первом вызове)
let cachedBotUsername: string | null = null;

/** Получить username бота (с кэшированием) */
export async function getBotUsername(): Promise<string> {
  if (cachedBotUsername) return cachedBotUsername;
  const me = await bot.api.getMe();
  cachedBotUsername = me.username;
  return cachedBotUsername;
}

// Rate limiting middleware (первым - до обработки запросов)
bot.use(rateLimitMiddleware);

// Logging middleware (без sensitive data)
bot.use(async (ctx, next) => {
  const start = Date.now();
  await next();
  const ms = Date.now() - start;

  // Не логируем полный текст сообщений - только тип и длину
  const textLength = ctx.message?.text?.length ?? 0;
  const hasCallback = !!ctx.callbackQuery?.data;

  logger.info({
    telegramId: ctx.from?.id,
    // username не логируем - персональные данные
    textLength,
    callback: hasCallback ? ctx.callbackQuery?.data?.split("_")[0] : undefined, // только префикс callback
    ms,
  }, "Request processed");
});

// Commands
bot.command("start", startCommand);
bot.command("admin", adminCommand);

// Admin message handler (search, broadcast)
bot.on("message", async (ctx, next) => {
  const handled = await handleAdminMessage(ctx);
  if (handled) return;
  return next();
});

// Support message forwarding middleware
bot.on("message", async (ctx, next) => {
  const telegramId = ctx.from?.id;
  if (!telegramId || !isAwaitingSupport(telegramId)) {
    return next();
  }

  // Юзер ожидает ввода сообщения в поддержку
  clearAwaitingSupport(telegramId);

  const adminId = config.ADMIN_TELEGRAM_ID;
  if (!adminId) {
    logger.warn({ telegramId }, "Admin ID not configured, cannot forward support message");
    await ctx.reply(texts.help.support.confirmation, {
      reply_markup: supportConfirmationKeyboard(),
    });
    return;
  }

  try {
    // Пересылаем сообщение админу
    await ctx.forwardMessage(Number(adminId));

    // Отправляем инфо об отправителе
    const username = ctx.from?.username ? `@${ctx.from.username}` : "без username";
    await bot.api.sendMessage(
      Number(adminId),
      `👆 Сообщение от пользователя ${username} (ID: ${telegramId})`
    );

    logger.info({ telegramId, adminId: Number(adminId) }, "Support message forwarded to admin");

    // Подтверждаем юзеру
    await ctx.reply(texts.help.support.confirmation, {
      reply_markup: supportConfirmationKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Failed to forward support message");
    await ctx.reply(texts.errors.generic);
  }
});

// Register all callback handlers
bot.use(adminComposer);
bot.use(callbackComposer);

// Error handling (без sensitive data из ctx.update)
bot.catch((err) => {
  const errorMessage = err.error instanceof Error ? err.error.message : String(err.error);
  logger.error({
    error: errorMessage,
    telegramId: err.ctx?.from?.id,
    updateType: err.ctx?.update ? Object.keys(err.ctx.update).filter(k => k !== "update_id")[0] : undefined,
  }, "Bot error");
});

/** Bot setup happens at import time via side effects above. This is a no-op kept for startup sequencing clarity. */
export function setupBot() {
  return bot;
}
