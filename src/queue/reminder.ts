import { Queue, Worker, Job, ConnectionOptions } from "bullmq";
import { Bot } from "grammy";
import { config } from "../config.js";
import { logger } from "../logger.js";
import { texts } from "../texts/ru.js";
import { paymentPricingKeyboard } from "../bot/keyboards/index.js";

// Redis connection config (inlined from connection.ts)
function parseRedisUrl(url: string): { host: string; port: number; password?: string; username?: string } {
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: parseInt(parsed.port) || 6379,
    password: parsed.password || undefined,
    username: parsed.username || undefined,
  };
}

const redisConnection = parseRedisUrl(config.REDIS_URL) as ConnectionOptions & ReturnType<typeof parseRedisUrl>;

export type ReminderType =
  | "aha_moment_check" // 15 мин после подключения
  | "remind_2h" // "попробую позже" → напоминание через 2ч
  | "remind_6h" // напоминание за 6ч до конца триала
  | "soft_deadline" // за 24ч до конца триала
  | "grace_period" // триал закончился
  | "final_push"; // последний шанс со скидкой

export interface ReminderJobData {
  telegramId: number;
  chatId: number;
  type: ReminderType;
  username?: string;
}

const QUEUE_NAME = "reminders";

// Флаг доступности Redis
let redisAvailable = false;
let reminderQueue: Queue<ReminderJobData> | null = null;
let worker: Worker<ReminderJobData> | null = null;

// Проверка доступности Redis перед запуском
async function checkRedisConnection(): Promise<boolean> {
  try {
    const IORedis = (await import("ioredis")).default;
    const client = new IORedis({
      host: redisConnection.host,
      port: redisConnection.port,
      password: redisConnection.password,
      maxRetriesPerRequest: 1,
      connectTimeout: 3000,
      retryStrategy: () => null, // не ретраить
    });

    await client.ping();
    await client.quit();
    return true;
  } catch {
    return false;
  }
}

export async function startReminderWorker(bot: Bot): Promise<boolean> {
  // Проверяем Redis перед запуском
  redisAvailable = await checkRedisConnection();

  if (!redisAvailable) {
    logger.warn("Redis unavailable - reminders disabled (bot will work without them)");
    return false;
  }

  try {
    // Создаём очередь
    reminderQueue = new Queue<ReminderJobData>(QUEUE_NAME, {
      connection: redisConnection,
      defaultJobOptions: {
        removeOnComplete: 100,
        removeOnFail: 500,
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 60_000,
        },
      },
    });

    // Создаём worker
    worker = new Worker<ReminderJobData>(
      QUEUE_NAME,
      async (job: Job<ReminderJobData>) => {
        const { telegramId, chatId, type } = job.data;

        logger.info({ telegramId, type, jobId: job.id }, "Processing reminder");

        try {
          await sendReminder(bot, chatId, type);
          logger.info({ telegramId, type }, "Reminder sent");
        } catch (error) {
          const err = error as Error;
          logger.error({ telegramId, type, error: err.message }, "Failed to send reminder");
          throw error;
        }
      },
      { connection: redisConnection, concurrency: 5 }
    );

    worker.on("failed", (job, err) => {
      logger.error(
        { jobId: job?.id, telegramId: job?.data.telegramId, error: err.message },
        "Reminder job failed"
      );
    });

    logger.info("Reminder worker started");
    return true;
  } catch (error) {
    logger.error({ error: (error as Error).message }, "Failed to start reminder worker");
    redisAvailable = false;
    return false;
  }
}

async function sendReminder(bot: Bot, chatId: number, type: ReminderType) {
  switch (type) {
    case "aha_moment_check":
      await bot.api.sendMessage(chatId, texts.funnel.ahaCheck, {
        reply_markup: {
          inline_keyboard: [
            [{ text: texts.buttons.ahaWorks, callback_data: "aha_works" }],
            [{ text: texts.buttons.ahaIssue, callback_data: "aha_issue" }],
            [{ text: texts.buttons.ahaLater, callback_data: "aha_later" }],
          ],
        },
      });
      break;

    case "remind_2h":
      await bot.api.sendMessage(
        chatId,
        texts.funnel.remind2hMessage,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: texts.buttons.ahaWorks, callback_data: "aha_works" }],
              [{ text: texts.buttons.ahaIssue, callback_data: "aha_issue" }],
              [{ text: texts.buttons.remindLater, callback_data: "remind_later_6h" }],
            ],
          },
        }
      );
      break;

    case "remind_6h":
      await bot.api.sendMessage(
        chatId,
        texts.funnel.remind6hMessage,
        {
          reply_markup: {
            inline_keyboard: [
              [{ text: texts.buttons.ahaWorks, callback_data: "aha_works" }],
              [{ text: texts.buttons.needHelp, callback_data: "support" }],
              [{ text: texts.buttons.backToMenu, callback_data: "back_to_start" }],
            ],
          },
        }
      );
      break;

    case "soft_deadline":
      await bot.api.sendMessage(chatId, texts.funnel.softDeadline, {
        reply_markup: paymentPricingKeyboard(),
      });
      break;

    case "grace_period":
      await bot.api.sendMessage(chatId, texts.funnel.gracePeriod, {
        reply_markup: paymentPricingKeyboard(),
      });
      break;

    case "final_push":
      await bot.api.sendMessage(chatId, texts.funnel.finalPush, {
        reply_markup: {
          inline_keyboard: [
            [{ text: texts.buttons.payMonthDiscount, callback_data: "pay_month_discount" }],
            [{ text: texts.buttons.regularPrices, callback_data: "pay" }],
          ],
        },
      });
      break;
  }
}

// Хелперы для планирования напоминаний
const DELAYS = {
  aha_moment_check: 15 * 60 * 1000, // 15 минут
  remind_2h: 2 * 60 * 60 * 1000, // 2 часа
  remind_6h: 6 * 60 * 60 * 1000, // 6 часов
  soft_deadline: 0, // вычисляется динамически
  grace_period: 0,
  final_push: 0,
};

export async function scheduleReminder(
  telegramId: number,
  chatId: number,
  type: ReminderType,
  delayMs?: number
) {
  // Graceful degradation: если Redis недоступен, просто логируем
  if (!redisAvailable || !reminderQueue) {
    logger.debug({ telegramId, type }, "Reminder skipped (Redis unavailable)");
    return;
  }

  const delay = delayMs ?? DELAYS[type];
  const jobId = `${type}:${telegramId}`;

  try {
    // Удаляем старую job если есть (перепланирование)
    const existingJob = await reminderQueue.getJob(jobId);
    if (existingJob) {
      await existingJob.remove();
    }

    await reminderQueue.add(
      type,
      { telegramId, chatId, type },
      { delay, jobId }
    );

    logger.info({ telegramId, type, delayMs: delay }, "Reminder scheduled");
  } catch (error) {
    logger.warn({ telegramId, type, error: (error as Error).message }, "Failed to schedule reminder");
  }
}

export async function cancelReminder(telegramId: number, type: ReminderType) {
  if (!redisAvailable || !reminderQueue) return;

  const jobId = `${type}:${telegramId}`;
  try {
    const job = await reminderQueue.getJob(jobId);
    if (job) {
      await job.remove();
      logger.info({ telegramId, type }, "Reminder cancelled");
    }
  } catch (error) {
    logger.warn({ telegramId, type, error: (error as Error).message }, "Failed to cancel reminder");
  }
}

export async function stopReminderWorker() {
  try {
    if (worker) {
      await worker.close();
    }
    if (reminderQueue) {
      await reminderQueue.close();
    }
    logger.info("Reminder worker stopped");
  } catch (error) {
    logger.warn({ error: (error as Error).message }, "Error stopping reminder worker");
  }
}
