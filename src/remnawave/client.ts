import { config } from "../config.js";
import { logger } from "../logger.js";

export interface RemnawaveUser {
  uuid: string;
  username: string;
  subscriptionUrl: string;
  shortUuid?: string;
  status: string;
  dataLimit: number;
  usedTraffic: number;
  expireAt: string | null;
}

/** Устройство пользователя из HWID системы Remnawave */
export interface HwidDevice {
  id: string;
  hwid: string;
  userUuid: string;
  deviceOs?: string;
  osVersion?: string;
  deviceModel?: string;
  userAgent?: string;
  lastSeenAt: string;
  createdAt: string;
}

/** Результат проверки anti-abuse между двумя юзерами */
export interface AbuseCheckResult {
  isSuspicious: boolean;
  reason?: string;
  sharedHwids?: string[];
  details?: Record<string, unknown>;
}

interface CreateUserParams {
  username: string;
  telegramId: bigint;
  expireAt?: Date;
  trafficLimitBytes?: number; // лимит трафика в байтах (для триала)
  deviceLimit?: number; // лимит устройств (HWID)
}

// Типы ошибок для различения
export class RemnawaveApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public responseBody?: string
  ) {
    super(message);
    this.name = "RemnawaveApiError";
  }
}

export class RemnawaveNetworkError extends Error {
  constructor(
    message: string,
    public cause?: Error
  ) {
    super(message);
    this.name = "RemnawaveNetworkError";
  }
}

// Mock data для разработки UX
const mockUsers = new Map<string, RemnawaveUser>();
const mockDevices = new Map<string, HwidDevice[]>(); // userUuid -> devices

function generateMockUser(telegramId: bigint, expireAt?: Date, trafficLimitBytes?: number): RemnawaveUser {
  const uuid = `mock-${telegramId}-${Date.now()}`;
  const user: RemnawaveUser = {
    uuid,
    username: `tg_${telegramId}`,
    subscriptionUrl: `https://sub.example.invalid/sub/${uuid}`,
    shortUuid: uuid.slice(0, 8),
    status: "active",
    dataLimit: trafficLimitBytes ?? 0, // 0 = unlimited
    usedTraffic: Math.floor(Math.random() * 500 * 1024 * 1024), // 0-500 MB
    expireAt: expireAt?.toISOString() ?? new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
  };
  mockUsers.set(telegramId.toString(), user);
  return user;
}

// Transient errors that can be retried
const TRANSIENT_ERRORS = [
  "ECONNRESET",
  "ETIMEDOUT",
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EPIPE",
  "EHOSTUNREACH",
];

function isTransientError(error: unknown): boolean {
  if (error instanceof Error) {
    // Network errors
    if ("code" in error && typeof error.code === "string") {
      return TRANSIENT_ERRORS.includes(error.code);
    }
    // Timeout
    if (error.name === "AbortError") {
      return true;
    }
  }
  return false;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class RemnawaveClient {
  private baseUrl: string;
  private subscriptionBaseUrl: string;
  private token: string;
  private authParam: string; // секретный параметр для nginx (key=value)
  private timeout = 10000; // 10 секунд таймаут
  private maxRetries = 3;
  private retryDelayMs = 1000; // начальная задержка 1 сек

  constructor() {
    this.baseUrl = (config.RW_URL ?? "").replace(/\/$/, "");
    this.token = config.RW_TOKEN ?? "";
    this.authParam = config.RW_AUTH_PARAM ?? "";
    // Subscription URL: используем отдельную переменную или fallback на baseUrl
    this.subscriptionBaseUrl = (config.RW_SUBSCRIPTION_BASE_URL ?? this.baseUrl).replace(/\/$/, "");
  }

  /** Добавляет секретный параметр к URL если настроен */
  private appendAuthParam(url: string): string {
    if (!this.authParam) return url;
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}${this.authParam}`;
  }

  /** Проверяет, включен ли mock-режим */
  isMockMode(): boolean {
    return config.RW_MOCK_MODE;
  }

  /** Проверяет, настроен ли реальный API */
  isConfigured(): boolean {
    return Boolean(this.baseUrl && this.token);
  }

  /** Health check - проверяет доступность API */
  async healthCheck(): Promise<{ ok: boolean; error?: string }> {
    if (this.isMockMode()) {
      return { ok: true };
    }

    if (!this.isConfigured()) {
      return { ok: false, error: "API not configured (missing RW_URL or RW_TOKEN)" };
    }

    // Пробуем несколько эндпоинтов для healthcheck
    const endpoints = [
      "/api/system/stats",
      "/api/users?size=1",
      "/api/keygen",
    ];

    for (const endpoint of endpoints) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);

        const response = await fetch(this.appendAuthParam(`${this.baseUrl}${endpoint}`), {
          method: "GET",
          headers: {
            Authorization: `Bearer ${this.token}`,
          },
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (response.ok) {
          return { ok: true };
        }

        // 401/403 = токен неверный - не пробуем другие эндпоинты
        if (response.status === 401 || response.status === 403) {
          return { ok: false, error: `Authentication failed (${response.status})` };
        }

        // 404 = эндпоинт не найден, пробуем следующий
        if (response.status === 404) {
          continue;
        }

        // Другие ошибки
        return { ok: false, error: `API returned ${response.status}` };
      } catch (error) {
        if (error instanceof Error) {
          if (error.name === "AbortError") {
            return { ok: false, error: "Connection timeout" };
          }
          return { ok: false, error: error.message };
        }
        return { ok: false, error: "Unknown error" };
      }
    }

    // Все эндпоинты вернули 404 - возможно API работает, но эндпоинты другие
    // Считаем что всё ок, если нет ошибок соединения
    return { ok: true };
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    retryCount = 0
  ): Promise<T> {
    if (this.isMockMode()) {
      logger.debug({ method, path, body, mock: true }, "Remnawave API request (MOCK MODE)");
      throw new Error("Mock mode enabled - use mock methods");
    }

    const url = this.appendAuthParam(`${this.baseUrl}${path}`);
    const requestId = `${method}:${path}:${Date.now()}`;

    logger.debug({ method, url, body, attempt: retryCount + 1 }, "Remnawave API request");

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.token}`,
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        logger.error(
          {
            requestId,
            status: response.status,
            error: errorText,
            path,
            method,
            attempt: retryCount + 1,
          },
          "Remnawave API error"
        );

        // Retry на 5xx ошибки
        if (response.status >= 500 && retryCount < this.maxRetries) {
          const delay = this.retryDelayMs * Math.pow(2, retryCount);
          logger.warn({ delay, retryCount: retryCount + 1 }, "Retrying after server error");
          await sleep(delay);
          return this.request(method, path, body, retryCount + 1);
        }

        throw new RemnawaveApiError(
          `API error: ${response.status} - ${errorText}`,
          response.status,
          errorText
        );
      }

      const data = await response.json();
      return data as T;
    } catch (error) {
      clearTimeout(timeoutId);

      // Retry на transient network errors
      if (isTransientError(error) && retryCount < this.maxRetries) {
        const delay = this.retryDelayMs * Math.pow(2, retryCount);
        logger.warn(
          {
            error: error instanceof Error ? error.message : "Unknown",
            delay,
            retryCount: retryCount + 1,
          },
          "Retrying after network error"
        );
        await sleep(delay);
        return this.request(method, path, body, retryCount + 1);
      }

      // Преобразуем в наши типы ошибок
      if (error instanceof RemnawaveApiError) {
        throw error;
      }

      if (error instanceof Error) {
        if (error.name === "AbortError") {
          throw new RemnawaveNetworkError(`Request timeout after ${this.timeout}ms`, error);
        }
        throw new RemnawaveNetworkError(error.message, error);
      }

      throw new RemnawaveNetworkError("Unknown network error");
    }
  }

  async createUser(params: CreateUserParams): Promise<RemnawaveUser> {
    const expireAt = params.expireAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000);

    if (this.isMockMode()) {
      const mockUser = generateMockUser(params.telegramId, expireAt, params.trafficLimitBytes);
      logger.info({
        telegramId: params.telegramId.toString(),
        uuid: mockUser.uuid,
        trafficLimitBytes: params.trafficLimitBytes,
        deviceLimit: params.deviceLimit,
        mock: true,
      }, "User created (MOCK)");
      return mockUser;
    }

    const body: Record<string, unknown> = {
      username: `tg_${params.telegramId}`,
      telegramId: Number(params.telegramId),
      expireAt: expireAt.toISOString(),
    };

    // Добавляем лимит трафика если указан (для триала)
    if (params.trafficLimitBytes !== undefined && params.trafficLimitBytes > 0) {
      body.trafficLimitBytes = params.trafficLimitBytes;
    }

    // Добавляем лимит устройств если указан
    if (params.deviceLimit !== undefined && params.deviceLimit > 0) {
      body.hwidDeviceLimit = params.deviceLimit;
    }

    // Добавляем дефолтный сквад если настроен
    if (config.RW_DEFAULT_SQUAD_UUID) {
      body.activeInternalSquads = [config.RW_DEFAULT_SQUAD_UUID];
    }

    const result = await this.request<{ response: RemnawaveUser }>("POST", "/api/users", body);

    logger.info(
      {
        telegramId: params.telegramId.toString(),
        uuid: result.response.uuid,
        deviceLimit: params.deviceLimit,
      },
      "User created in Remnawave"
    );

    // Если subscriptionUrl не пришел в ответе, формируем его
    if (!result.response.subscriptionUrl && result.response.uuid) {
      result.response.subscriptionUrl = this.buildSubscriptionUrl(result.response.uuid);
    }

    return result.response;
  }

  async getUser(uuid: string): Promise<RemnawaveUser | null> {
    if (this.isMockMode()) {
      for (const user of mockUsers.values()) {
        if (user.uuid === uuid) {
          logger.debug({ uuid, mock: true }, "User found (MOCK)");
          return user;
        }
      }
      logger.debug({ uuid, mock: true }, "User not found (MOCK)");
      return null;
    }

    try {
      const result = await this.request<{ response: RemnawaveUser }>("GET", `/api/users/${uuid}`);
      return result.response;
    } catch (error) {
      if (error instanceof RemnawaveApiError && error.statusCode === 404) {
        return null;
      }
      throw error;
    }
  }

  async getUserByTelegramId(telegramId: bigint): Promise<RemnawaveUser | null> {
    if (this.isMockMode()) {
      const user = mockUsers.get(telegramId.toString());
      logger.debug(
        { telegramId: telegramId.toString(), found: !!user, mock: true },
        "User lookup by telegramId (MOCK)"
      );
      return user ?? null;
    }

    try {
      const result = await this.request<{ response: RemnawaveUser }>(
        "GET",
        `/api/users/by-telegram-id/${telegramId}`
      );
      return result.response;
    } catch (error) {
      if (error instanceof RemnawaveApiError && error.statusCode === 404) {
        return null;
      }
      throw error;
    }
  }

  async getUserByUsername(username: string): Promise<RemnawaveUser | null> {
    if (this.isMockMode()) {
      for (const user of mockUsers.values()) {
        if (user.username === username) {
          return user;
        }
      }
      return null;
    }

    try {
      const result = await this.request<{ response: RemnawaveUser }>(
        "GET",
        `/api/users/by-username/${encodeURIComponent(username)}`
      );
      return result.response;
    } catch (error) {
      if (error instanceof RemnawaveApiError && error.statusCode === 404) {
        return null;
      }
      throw error;
    }
  }

  async disableUser(uuid: string): Promise<void> {
    if (this.isMockMode()) {
      for (const user of mockUsers.values()) {
        if (user.uuid === uuid) {
          user.status = "disabled";
          logger.info({ uuid, mock: true }, "User disabled (MOCK)");
          return;
        }
      }
      return;
    }

    await this.request("POST", "/api/users/disable", { uuid });
    logger.info({ uuid }, "User disabled in Remnawave");
  }

  async enableUser(uuid: string): Promise<void> {
    if (this.isMockMode()) {
      for (const user of mockUsers.values()) {
        if (user.uuid === uuid) {
          user.status = "active";
          logger.info({ uuid, mock: true }, "User enabled (MOCK)");
          return;
        }
      }
      return;
    }

    await this.request("POST", "/api/users/enable", { uuid });
    logger.info({ uuid }, "User enabled in Remnawave");
  }

  /**
   * Обновляет дату истечения подписки пользователя в Remnawave.
   * Также включает пользователя (status: active) если он был отключён.
   */
  async updateUserExpiry(uuid: string, expireAt: Date): Promise<RemnawaveUser> {
    if (this.isMockMode()) {
      for (const user of mockUsers.values()) {
        if (user.uuid === uuid) {
          user.expireAt = expireAt.toISOString();
          user.status = "active";
          logger.info({ uuid, expireAt: user.expireAt, mock: true }, "User expiry updated (MOCK)");
          return user;
        }
      }
      throw new RemnawaveApiError("User not found", 404);
    }

    const body = {
      uuid,
      expireAt: expireAt.toISOString(),
      status: "ACTIVE", // Включаем юзера при продлении
    };

    const result = await this.request<{ response: RemnawaveUser }>("PATCH", "/api/users", body);

    logger.info(
      { uuid, expireAt: expireAt.toISOString() },
      "User expiry updated in Remnawave"
    );

    return result.response;
  }

  /**
   * Обновляет лимит устройств (HWID) для пользователя.
   * @param uuid - UUID пользователя в Remnawave
   * @param deviceLimit - новый лимит устройств (0 или undefined = без лимита)
   */
  async updateUserDeviceLimit(uuid: string, deviceLimit: number): Promise<RemnawaveUser> {
    if (this.isMockMode()) {
      for (const user of mockUsers.values()) {
        if (user.uuid === uuid) {
          logger.info({ uuid, deviceLimit, mock: true }, "User device limit updated (MOCK)");
          return user;
        }
      }
      throw new RemnawaveApiError("User not found", 404);
    }

    const body: Record<string, unknown> = { uuid };

    // deviceLimit > 0 = установить лимит
    // deviceLimit === 0 = удалить лимит (unlimited)
    body.hwidDeviceLimit = deviceLimit > 0 ? deviceLimit : null;

    const result = await this.request<{ response: RemnawaveUser }>("PATCH", "/api/users", body);

    logger.info({ uuid, deviceLimit }, "User device limit updated in Remnawave");

    return result.response;
  }

  /**
   * Updates the traffic limit for a user.
   * Used when upgrading from trial to paid (e.g. 10GB → 150GB or unlimited).
   * @param uuid - UUID пользователя в Remnawave
   * @param limitBytes - new traffic limit in bytes (0 = unlimited)
   * @param resetUsed - if true, resets used traffic counter to 0
   */
  async updateUserTrafficLimit(uuid: string, limitBytes: number, resetUsed = false): Promise<RemnawaveUser> {
    if (this.isMockMode()) {
      for (const user of mockUsers.values()) {
        if (user.uuid === uuid) {
          user.dataLimit = limitBytes;
          if (resetUsed) user.usedTraffic = 0;
          logger.info({ uuid, limitBytes, resetUsed, mock: true }, "User traffic limit updated (MOCK)");
          return user;
        }
      }
      throw new RemnawaveApiError("User not found", 404);
    }

    const body: Record<string, unknown> = {
      uuid,
      trafficLimitBytes: limitBytes,
    };

    if (resetUsed) {
      body.usedTrafficBytes = 0;
    }

    const result = await this.request<{ response: RemnawaveUser }>("PATCH", "/api/users", body);

    logger.info({ uuid, limitBytes, resetUsed }, "User traffic limit updated in Remnawave");

    return result.response;
  }

  /**
   * Добавляет трафик к лимиту пользователя (для докупки).
   * @param uuid - UUID пользователя в Remnawave
   * @param addBytes - количество байт для добавления
   */
  async addTrafficBytes(uuid: string, addBytes: number): Promise<RemnawaveUser> {
    if (this.isMockMode()) {
      for (const user of mockUsers.values()) {
        if (user.uuid === uuid) {
          user.dataLimit += addBytes;
          logger.info({ uuid, addBytes, newLimit: user.dataLimit, mock: true }, "Traffic added (MOCK)");
          return user;
        }
      }
      throw new RemnawaveApiError("User not found", 404);
    }

    // Сначала получаем текущий лимит
    const currentUser = await this.getUser(uuid);
    if (!currentUser) {
      throw new RemnawaveApiError("User not found", 404);
    }

    const newLimit = currentUser.dataLimit + addBytes;

    const body = {
      uuid,
      trafficLimitBytes: newLimit,
    };

    const result = await this.request<{ response: RemnawaveUser }>("PATCH", "/api/users", body);

    logger.info(
      { uuid, addBytes, oldLimit: currentUser.dataLimit, newLimit },
      "Traffic added to user in Remnawave"
    );

    return result.response;
  }

  /** Формирует subscription URL для UUID */
  private buildSubscriptionUrl(uuid: string): string {
    return `${this.subscriptionBaseUrl}/sub/${uuid}`;
  }

  /** Получить subscription URL для пользователя */
  async getSubscriptionUrl(telegramId: bigint): Promise<string | null> {
    if (this.isMockMode()) {
      const user = mockUsers.get(telegramId.toString());
      return user?.subscriptionUrl ?? `https://sub.example.invalid/sub/mock-${telegramId}`;
    }

    // Получаем пользователя и берем subscriptionUrl из ответа
    const user = await this.getUserByTelegramId(telegramId);
    if (!user) {
      return null;
    }

    // Если subscriptionUrl есть в ответе - используем его
    if (user.subscriptionUrl) {
      return user.subscriptionUrl;
    }

    // Fallback: формируем URL на основе uuid
    return this.buildSubscriptionUrl(user.uuid);
  }

  /** Синхронная версия для обратной совместимости (формирует URL по UUID) */
  buildSubscriptionUrlSync(uuid: string): string {
    if (this.isMockMode()) {
      return `https://sub.example.invalid/sub/${uuid}`;
    }
    return this.buildSubscriptionUrl(uuid);
  }

  /** Получить использованный трафик в МБ */
  async getUsedTrafficMB(telegramId: bigint): Promise<number> {
    if (this.isMockMode()) {
      const user = mockUsers.get(telegramId.toString());
      return user ? Math.round(user.usedTraffic / (1024 * 1024)) : Math.floor(Math.random() * 500);
    }

    const user = await this.getUserByTelegramId(telegramId);
    if (!user) {
      return 0;
    }

    return Math.round(user.usedTraffic / (1024 * 1024));
  }

  /** Получить информацию о трафике (использовано и лимит) */
  async getTrafficInfo(telegramId: bigint): Promise<{ usedMB: number; limitMB: number }> {
    if (this.isMockMode()) {
      const user = mockUsers.get(telegramId.toString());
      if (!user) {
        return { usedMB: 0, limitMB: 0 };
      }
      return {
        usedMB: Math.round(user.usedTraffic / (1024 * 1024)),
        limitMB: user.dataLimit > 0 ? Math.round(user.dataLimit / (1024 * 1024)) : 0,
      };
    }

    const user = await this.getUserByTelegramId(telegramId);
    if (!user) {
      return { usedMB: 0, limitMB: 0 };
    }

    return {
      usedMB: Math.round(user.usedTraffic / (1024 * 1024)),
      limitMB: user.dataLimit > 0 ? Math.round(user.dataLimit / (1024 * 1024)) : 0,
    };
  }

  // ========== HWID Anti-Abuse Methods ==========

  /**
   * Получить список устройств пользователя по UUID.
   * Использует эндпоинт /api/hwid-user-devices/{userUuid}
   */
  async getUserDevices(userUuid: string): Promise<HwidDevice[]> {
    if (this.isMockMode()) {
      const devices = mockDevices.get(userUuid) ?? [];
      logger.debug({ userUuid, deviceCount: devices.length, mock: true }, "Get user devices (MOCK)");
      return devices;
    }

    try {
      const result = await this.request<{ response: HwidDevice[] }>(
        "GET",
        `/api/hwid/devices/${userUuid}`
      );
      return result.response ?? [];
    } catch (error) {
      // Если эндпоинт не существует или юзер не найден — возвращаем пустой массив
      if (error instanceof RemnawaveApiError && (error.statusCode === 404 || error.statusCode === 400)) {
        logger.debug({ userUuid, error: error.message }, "HWID devices not found or endpoint unavailable");
        return [];
      }
      // Логируем но не падаем — anti-abuse не должен ломать основной flow
      logger.warn({ userUuid, error: error instanceof Error ? error.message : "Unknown" }, "Failed to get user devices");
      return [];
    }
  }

  /**
   * Проверяет двух пользователей на подозрительную связь (общие устройства).
   * Используется для anti-abuse в реферальной системе.
   *
   * @returns AbuseCheckResult с флагом isSuspicious и деталями
   */
  async checkReferralAbuse(referrerUuid: string, referredUuid: string): Promise<AbuseCheckResult> {
    if (this.isMockMode()) {
      // В mock режиме всегда возвращаем "не подозрительно"
      return { isSuspicious: false };
    }

    try {
      // Получаем устройства обоих юзеров параллельно
      const [referrerDevices, referredDevices] = await Promise.all([
        this.getUserDevices(referrerUuid),
        this.getUserDevices(referredUuid),
      ]);

      // Если у кого-то нет устройств — не можем проверить, пропускаем
      if (referrerDevices.length === 0 || referredDevices.length === 0) {
        logger.debug(
          { referrerUuid, referredUuid, referrerDevices: referrerDevices.length, referredDevices: referredDevices.length },
          "Cannot check abuse: missing device data"
        );
        return { isSuspicious: false, reason: "insufficient_data" };
      }

      // Собираем HWID обоих юзеров
      const referrerHwids = new Set(referrerDevices.map(d => d.hwid));
      const referredHwids = new Set(referredDevices.map(d => d.hwid));

      // Ищем пересечения
      const sharedHwids = [...referrerHwids].filter(hwid => referredHwids.has(hwid));

      if (sharedHwids.length > 0) {
        logger.warn(
          { referrerUuid, referredUuid, sharedHwids },
          "ABUSE DETECTED: shared HWID between referrer and referred"
        );
        return {
          isSuspicious: true,
          reason: "shared_hwid",
          sharedHwids,
          details: {
            referrerDeviceCount: referrerDevices.length,
            referredDeviceCount: referredDevices.length,
          },
        };
      }

      return { isSuspicious: false };
    } catch (error) {
      // Ошибка проверки не должна блокировать платёж — логируем и пропускаем
      logger.error(
        { referrerUuid, referredUuid, error: error instanceof Error ? error.message : "Unknown" },
        "Abuse check failed, allowing transaction"
      );
      return { isSuspicious: false, reason: "check_failed" };
    }
  }
}

export const remnawave = new RemnawaveClient();
