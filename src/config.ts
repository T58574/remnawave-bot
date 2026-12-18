import { z } from "zod";

const envSchema = z.object({
  BOT_TOKEN: z.string().min(1, "BOT_TOKEN is required"),
  // Remnawave API
  RW_URL: z.string().url().optional(),
  RW_TOKEN: z.string().optional(),
  // URL для подписок (если отличается от panel URL, например sub.example.com)
  RW_SUBSCRIPTION_BASE_URL: z.string().url().optional(),
  // Секретный параметр для доступа к API (формат: key=value, например LLENEikX=SdYLAUIz)
  RW_AUTH_PARAM: z.string().optional(),
  // UUID дефолтного сквада для новых юзеров
  RW_DEFAULT_SQUAD_UUID: z.string().uuid().optional(),
  // Mock mode: true = возвращать заглушки вместо реальных API запросов
  RW_MOCK_MODE: z
    .string()
    .transform((v) => v === "true" || v === "1")
    .default("true"),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  ADMIN_TELEGRAM_ID: z
    .string()
    .transform((v) => (v ? BigInt(v) : undefined))
    .optional(),
  // СБП оплата (опционально — отключено)
  // SBP_PHONE: z.string().optional(),
  // SBP_BANK: z.string().optional(),
  // SBP_RECIPIENT: z.string().optional(),
  // YooKassa (опционально — если не настроено, только СБП)
  YOOKASSA_SHOP_ID: z.string().optional(),
  YOOKASSA_SECRET_KEY: z.string().optional(),
});

function loadConfig() {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.error("Invalid environment variables:");
    for (const error of result.error.errors) {
      console.error(`  ${error.path.join(".")}: ${error.message}`);
    }
    process.exit(1);
  }

  return result.data;
}

export const config = loadConfig();
export type Config = z.infer<typeof envSchema>;

// Single plan: Standard (200 ГБ, 3 устройства, 200₽/мес)
export const pricing = {
  plan: {
    name: "Standard",
    month: 200,
    trafficLimitGB: 200,
    deviceLimit: 3,
  },

  // Бонусы
  referralBonusDays: 7,
  firstPurchaseBonusDays: 3,

  // Триал
  trialDays: 1,
  trialTrafficLimitGB: 10,
  trialDeviceLimit: 1,
  get trialTrafficLimitBytes() {
    return this.trialTrafficLimitGB * 1024 * 1024 * 1024;
  },

  // Скидки (для funnel)
  firstMonthDiscount: 25,
  get monthWithDiscount() {
    return Math.round(this.plan.month * (1 - this.firstMonthDiscount / 100));
  },
} as const;
