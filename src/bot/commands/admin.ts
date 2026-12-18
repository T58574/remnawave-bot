import { Context } from "grammy";
import { config } from "../../config.js";
import { logger } from "../../logger.js";
import { texts } from "../../texts/ru.js";
import { adminMainKeyboard } from "../keyboards/admin.js";

// Middleware для проверки прав админа
export function isAdmin(ctx: Context): boolean {
  const telegramId = ctx.from?.id;
  if (!telegramId || !config.ADMIN_TELEGRAM_ID) {
    return false;
  }
  return BigInt(telegramId) === config.ADMIN_TELEGRAM_ID;
}

// /admin command
export async function adminCommand(ctx: Context) {
  if (!isAdmin(ctx)) {
    return; // Молча игнорируем
  }

  logger.info({ telegramId: ctx.from?.id, action: "admin_panel" }, "Admin panel opened");

  await ctx.reply(texts.admin.panel.main, {
    reply_markup: adminMainKeyboard(),
  });
}
