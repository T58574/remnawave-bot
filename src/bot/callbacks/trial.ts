import { Context } from "grammy";
import { db } from "../../db.js";
import { logger } from "../../logger.js";
import { texts } from "../../texts/ru.js";
import { pricing } from "../../config.js";
import {
  platformKeyboard,
  platformOtherKeyboard,
  iosInstructionsKeyboard,
  androidInstructionsKeyboard,
  windowsInstructionsKeyboard,
  macosInstructionsKeyboard,
  linuxInstructionsKeyboard,
  androidTvInstructionsKeyboard,
  afterCopyLinkKeyboard,
  alreadyHasTrialKeyboard,
  statusTrialKeyboard,
} from "../keyboards/index.js";
import { formatDateMsk } from "../../utils/date.js";
import { remnawave } from "../../remnawave/client.js";
import { scheduleReminder } from "../../queue/reminder.js";

type Platform = "ios" | "android" | "windows" | "macos" | "linux" | "android_tv";

// In-memory лок для защиты от race condition при активации триала
// Ключ: telegramId, значение: timestamp когда лок был взят
const trialActivationLocks = new Map<string, number>();
const LOCK_TTL_MS = 30000; // 30 секунд максимум на операцию

// Cleanup expired locks every 5 minutes to prevent memory leak
setInterval(() => {
  const now = Date.now();
  for (const [key, timestamp] of trialActivationLocks.entries()) {
    if (now - timestamp > LOCK_TTL_MS * 2) {
      trialActivationLocks.delete(key);
    }
  }
}, 300000);

function acquireTrialLock(telegramId: bigint): boolean {
  const key = telegramId.toString();
  const now = Date.now();
  const existingLock = trialActivationLocks.get(key);

  if (existingLock && now - existingLock < LOCK_TTL_MS) {
    return false;
  }

  trialActivationLocks.set(key, now);
  return true;
}

function releaseTrialLock(telegramId: bigint): void {
  trialActivationLocks.delete(telegramId.toString());
}

/** Сохранить платформу пользователя в БД */
async function savePlatform(telegramId: bigint, platform: Platform): Promise<void> {
  await db.user.update({
    where: { telegramId },
    data: { platform },
  });
}

/** Получить платформу пользователя из БД */
export async function getUserPlatform(telegramId: bigint): Promise<Platform | null> {
  const user = await db.user.findUnique({
    where: { telegramId },
    select: { platform: true },
  });
  return (user?.platform as Platform) ?? null;
}

// activate_trial - Start trial activation
export async function activateTrialCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  const telegramIdBigInt = BigInt(telegramId);

  // Защита от race condition: пытаемся взять лок
  if (!acquireTrialLock(telegramIdBigInt)) {
    logger.warn({ telegramId }, "Trial activation blocked by lock (double-click protection)");
    await ctx.answerCallbackQuery({ text: texts.toasts.pleaseWait });
    return;
  }

  try {
    await ctx.answerCallbackQuery();

    // Шаг 1: Проверяем юзера в БД (без транзакции)
    const existingUser = await db.user.findUnique({
      where: { telegramId: telegramIdBigInt },
      include: { subscription: true },
    });

    // Check if user already has trial/subscription
    if (existingUser?.subscription) {
      const now = new Date();
      if (existingUser.subscription.expiresAt > now) {
        const expiresAt = formatDateMsk(existingUser.subscription.expiresAt);
        await ctx.editMessageText(texts.errors.alreadyHasTrial(expiresAt), {
          reply_markup: alreadyHasTrialKeyboard(),
        });
        return;
      }
    }

    const trialExpiresAt = new Date(Date.now() + pricing.trialDays * 24 * 60 * 60 * 1000);

    // Шаг 2: Создаём юзера в Remnawave (API-FIRST, до БД)
    // Триальщики получают лимит трафика (10 GB) и 1 устройство
    const rwUser = await remnawave.createUser({
      username: ctx.from?.username ?? `user_${telegramId}`,
      telegramId: telegramIdBigInt,
      expireAt: trialExpiresAt,
      trafficLimitBytes: pricing.trialTrafficLimitBytes,
      deviceLimit: pricing.trialDeviceLimit,
    });

    // Шаг 3: Сохраняем в локальную БД (после успешного API)
    if (!existingUser) {
      await db.user.create({
        data: {
          telegramId: telegramIdBigInt,
          username: ctx.from?.username ?? null,
          rwUuid: rwUser.uuid,
          subscriptionUrl: rwUser.subscriptionUrl,
          subscription: {
            create: {
              status: "trial",
              expiresAt: trialExpiresAt,
            },
          },
        },
      });
    } else if (!existingUser.subscription) {
      // Юзер есть, но нет подписки — обновляем и создаём подписку
      await db.user.update({
        where: { id: existingUser.id },
        data: {
          rwUuid: rwUser.uuid,
          subscriptionUrl: rwUser.subscriptionUrl,
        },
      });
      await db.subscription.create({
        data: {
          userId: existingUser.id,
          status: "trial",
          expiresAt: trialExpiresAt,
        },
      });
    }

    logger.info({ telegramId, action: "activate_trial", rwUuid: rwUser.uuid, mock: remnawave.isMockMode() }, "Trial activated");

    // Show platform selection
    await ctx.editMessageText(texts.trial.ready, {
      reply_markup: platformKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId, action: "activate_trial" }, "Trial activation error");
    await ctx.answerCallbackQuery({ text: texts.toasts.error });
  } finally {
    // Всегда освобождаем лок
    releaseTrialLock(telegramIdBigInt);
  }
}

// Platform callback config
const PLATFORM_CONFIG: Record<Platform, { text: string; keyboard: () => ReturnType<typeof iosInstructionsKeyboard> }> = {
  ios: { text: texts.trial.instructions.ios, keyboard: iosInstructionsKeyboard },
  android: { text: texts.trial.instructions.android, keyboard: androidInstructionsKeyboard },
  windows: { text: texts.trial.instructions.windows, keyboard: windowsInstructionsKeyboard },
  macos: { text: texts.trial.instructions.macos, keyboard: macosInstructionsKeyboard },
  linux: { text: texts.trial.instructions.linux, keyboard: linuxInstructionsKeyboard },
  android_tv: { text: texts.trial.instructions.androidTv, keyboard: androidTvInstructionsKeyboard },
};

function createPlatformCallback(platform: Platform) {
  return async function (ctx: Context) {
    const telegramId = ctx.from?.id;
    if (!telegramId) return;

    try {
      await ctx.answerCallbackQuery();
      await savePlatform(BigInt(telegramId), platform);

      logger.info({ telegramId, action: "select_platform", data: { platform } }, "Platform selected");

      const cfg = PLATFORM_CONFIG[platform];
      await ctx.editMessageText(cfg.text, {
        reply_markup: cfg.keyboard(),
      });
    } catch (error) {
      logger.error({ error: (error as Error).message, telegramId }, `Platform ${platform} callback error`);
    }
  };
}

export const platformIosCallback = createPlatformCallback("ios");
export const platformAndroidCallback = createPlatformCallback("android");
export const platformWindowsCallback = createPlatformCallback("windows");
export const platformMacosCallback = createPlatformCallback("macos");
export const platformLinuxCallback = createPlatformCallback("linux");
export const platformAndroidTvCallback = createPlatformCallback("android_tv");

// platform_other - Show other device options (Windows, macOS, Linux, Android TV)
export async function platformOtherCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "platform_other" }, "Other platforms requested");

    await ctx.editMessageText(texts.trial.ready, {
      reply_markup: platformOtherKeyboard(),
    });
  } catch (error) {
    logger.error({ error: (error as Error).message, telegramId }, "Platform other callback error");
  }
}

// copy_subscription_link - Copy subscription link
export async function copySubscriptionLinkCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery({ text: texts.toasts.linkBelow });

    const user = await db.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    // Берём URL из базы или получаем через remnawave клиент
    const subscriptionUrl = user?.subscriptionUrl ?? await remnawave.getSubscriptionUrl(BigInt(telegramId));

    if (!subscriptionUrl) {
      logger.warn({ telegramId }, "Subscription URL not found");
      await ctx.reply(texts.errors.generic);
      return;
    }

    logger.info({ telegramId, action: "copy_subscription_link", mock: remnawave.isMockMode() }, "Subscription link requested");

    await ctx.reply(texts.trial.subscriptionLink(subscriptionUrl), {
      parse_mode: "Markdown",
      reply_markup: afterCopyLinkKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Copy subscription link error");
  }
}

// confirm_connected - User confirms connection
export async function confirmConnectedCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery({ text: texts.toasts.great });

    const user = await db.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
      include: { subscription: true },
    });

    const expiresAt = user?.subscription?.expiresAt
      ? formatDateMsk(user.subscription.expiresAt)
      : formatDateMsk(new Date(Date.now() + pricing.trialDays * 24 * 60 * 60 * 1000));

    logger.info({ telegramId, action: "confirm_connected" }, "User confirmed connection");

    const chatId = ctx.chat?.id;
    if (chatId) {
      await scheduleReminder(telegramId, chatId, "aha_moment_check");
    }

    await ctx.editMessageText(texts.trial.connected(expiresAt), {
      reply_markup: statusTrialKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Confirm connected error");
  }
}

// get_subscription_link - Get subscription link (for returning users)
export async function getSubscriptionLinkCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    const user = await db.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });

    // Берём URL из базы или получаем через remnawave клиент
    const subscriptionUrl = user?.subscriptionUrl ?? await remnawave.getSubscriptionUrl(BigInt(telegramId));

    if (!subscriptionUrl) {
      logger.warn({ telegramId }, "Subscription URL not found");
      await ctx.reply(texts.errors.generic);
      return;
    }

    logger.info({ telegramId, action: "get_subscription_link", mock: remnawave.isMockMode() }, "Subscription link requested");

    await ctx.reply(texts.trial.subscriptionLink(subscriptionUrl), {
      parse_mode: "Markdown",
      reply_markup: afterCopyLinkKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Get subscription link error");
  }
}

// setup_instructions - Show platform selection (always show choice, don't auto-select)
export async function setupInstructionsCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "setup_instructions" }, "Setup instructions requested");

    // Always show platform selection, let user choose
    await ctx.editMessageText(texts.trial.ready, {
      reply_markup: platformKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Setup instructions error");
  }
}

// select_platform - Return to platform selection
export async function selectPlatformCallback(ctx: Context) {
  const telegramId = ctx.from?.id;
  if (!telegramId) return;

  try {
    await ctx.answerCallbackQuery();

    logger.info({ telegramId, action: "select_platform" }, "Platform selection requested");

    await ctx.editMessageText(texts.trial.ready, {
      reply_markup: platformKeyboard(),
    });
  } catch (error) {
    const err = error as Error;
    logger.error({ error: err.message, telegramId }, "Select platform callback error");
  }
}
