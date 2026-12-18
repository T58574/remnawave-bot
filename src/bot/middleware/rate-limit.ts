import { Context, NextFunction } from "grammy";
import { logger } from "../../logger.js";

interface RateLimitEntry {
  count: number;
  firstRequest: number;
  blocked: boolean;
  blockedUntil?: number;
}

// In-memory rate limiter (для продакшена лучше Redis)
const rateLimits = new Map<string, RateLimitEntry>();

// Конфигурация
const WINDOW_MS = 60000; // 1 минута
const MAX_REQUESTS = 30; // максимум 30 запросов в минуту
const BLOCK_DURATION_MS = 300000; // блокировка на 5 минут при превышении

// Очистка старых записей каждые 5 минут
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimits.entries()) {
    // Удаляем записи старше 10 минут
    if (now - entry.firstRequest > 600000) {
      rateLimits.delete(key);
    }
  }
}, 300000);

export async function rateLimitMiddleware(ctx: Context, next: NextFunction): Promise<void> {
  const telegramId = ctx.from?.id;
  if (!telegramId) {
    return next();
  }

  const key = telegramId.toString();
  const now = Date.now();

  let entry = rateLimits.get(key);

  // Проверяем блокировку
  if (entry?.blocked) {
    if (entry.blockedUntil && now < entry.blockedUntil) {
      logger.warn({ telegramId, blockedUntil: entry.blockedUntil }, "Rate limited user attempted request");
      // Молча игнорируем - не отвечаем спамеру
      return;
    }
    // Блокировка истекла - сбрасываем
    entry = undefined;
  }

  if (!entry || now - entry.firstRequest > WINDOW_MS) {
    // Новое окно
    rateLimits.set(key, {
      count: 1,
      firstRequest: now,
      blocked: false,
    });
    return next();
  }

  entry.count++;

  if (entry.count > MAX_REQUESTS) {
    // Превышен лимит - блокируем
    entry.blocked = true;
    entry.blockedUntil = now + BLOCK_DURATION_MS;

    logger.warn(
      { telegramId, count: entry.count, blockedUntil: entry.blockedUntil },
      "User rate limited and blocked"
    );

    // Можно уведомить юзера один раз
    try {
      await ctx.reply("⚠️ Слишком много запросов. Подождите несколько минут.");
    } catch {
      // ignore - возможно уже заблокированы Telegram
    }

    return;
  }

  return next();
}

// Отдельный rate limiter для admin операций (строже)
const adminRateLimits = new Map<string, RateLimitEntry>();
const ADMIN_WINDOW_MS = 10000; // 10 секунд
const ADMIN_MAX_REQUESTS = 5; // 5 операций за 10 секунд

export async function adminRateLimitMiddleware(ctx: Context, next: NextFunction): Promise<void> {
  const telegramId = ctx.from?.id;
  if (!telegramId) {
    return next();
  }

  const key = `admin_${telegramId}`;
  const now = Date.now();

  let entry = adminRateLimits.get(key);

  if (!entry || now - entry.firstRequest > ADMIN_WINDOW_MS) {
    adminRateLimits.set(key, {
      count: 1,
      firstRequest: now,
      blocked: false,
    });
    return next();
  }

  entry.count++;

  if (entry.count > ADMIN_MAX_REQUESTS) {
    logger.warn({ telegramId, count: entry.count }, "Admin rate limited");
    await ctx.answerCallbackQuery({ text: "Слишком быстро! Подождите." });
    return;
  }

  return next();
}
