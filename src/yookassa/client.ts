import { YooKassa, CurrencyEnum } from "@webzaytsev/yookassa-ts-sdk";
import { config } from "../config.js";
import { logger } from "../logger.js";

// Types
export interface CreatePaymentParams {
  amount: number; // рубли
  plan: string; // start_month, etc.
  telegramId: bigint;
  description: string;
  returnUrl: string;
}

export interface YooKassaPaymentResult {
  paymentId: string;
  status: PaymentStatus;
  confirmationUrl?: string;
  paidAt?: Date;
  canceledAt?: Date;
  cancelReason?: string;
}

export type PaymentStatus =
  | "pending"
  | "waiting_for_capture"
  | "succeeded"
  | "canceled";

class YooKassaClient {
  private sdk: ReturnType<typeof YooKassa> | null = null;

  constructor() {
    if (config.YOOKASSA_SHOP_ID && config.YOOKASSA_SECRET_KEY) {
      this.sdk = YooKassa({
        shop_id: config.YOOKASSA_SHOP_ID,
        secret_key: config.YOOKASSA_SECRET_KEY,
      });
      logger.info("YooKassa client initialized");
    } else {
      logger.info("YooKassa not configured (YOOKASSA_SHOP_ID or YOOKASSA_SECRET_KEY missing)");
    }
  }

  isConfigured(): boolean {
    return this.sdk !== null;
  }

  async createPayment(
    params: CreatePaymentParams,
    idempotencyKey: string
  ): Promise<YooKassaPaymentResult> {
    if (!this.sdk) {
      throw new Error("YooKassa not configured");
    }

    try {
      const payment = await this.sdk.payments.create(
        {
          amount: {
            value: params.amount.toFixed(2),
            currency: CurrencyEnum.RUB,
          },
          confirmation: {
            type: "redirect",
            return_url: params.returnUrl,
          },
          capture: true,
          description: params.description,
          metadata: {
            telegramId: params.telegramId.toString(),
            plan: params.plan,
          },
        },
        idempotencyKey
      );

      logger.info(
        {
          paymentId: payment.id,
          telegramId: params.telegramId.toString(),
          amount: params.amount,
          plan: params.plan,
        },
        "YooKassa payment created"
      );

      return {
        paymentId: payment.id,
        status: payment.status as PaymentStatus,
        confirmationUrl:
          payment.confirmation?.type === "redirect"
            ? payment.confirmation.confirmation_url
            : undefined,
      };
    } catch (error) {
      logger.error(
        {
          telegramId: params.telegramId.toString(),
          amount: params.amount,
          error: (error as Error).message,
        },
        "Failed to create YooKassa payment"
      );
      throw error;
    }
  }

  async getPaymentStatus(paymentId: string): Promise<YooKassaPaymentResult> {
    if (!this.sdk) {
      throw new Error("YooKassa not configured");
    }

    const payment = await this.sdk.payments.load(paymentId);

    return {
      paymentId: payment.id,
      status: payment.status as PaymentStatus,
      paidAt: payment.paid ? new Date(payment.captured_at ?? payment.created_at) : undefined,
      canceledAt: payment.status === "canceled" ? new Date() : undefined,
      cancelReason: payment.cancellation_details?.reason,
    };
  }
}

export const yookassa = new YooKassaClient();
