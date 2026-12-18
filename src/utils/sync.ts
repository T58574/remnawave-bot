import { db } from "../db.js";
import { logger } from "../logger.js";
import { remnawave } from "../remnawave/client.js";

/**
 * Verifies that a user with an active subscription in local DB
 * actually exists in Remnawave panel.
 *
 * If user was deleted from panel, marks local subscription as expired
 * and clears rwUuid/subscriptionUrl.
 *
 * @returns true if subscription is valid (or can't be verified), false if user was deleted from panel
 */
export async function verifySubscriptionWithPanel(telegramId: bigint): Promise<boolean> {
  if (remnawave.isMockMode()) return true;

  const user = await db.user.findUnique({
    where: { telegramId },
    include: { subscription: true },
  });

  // Nothing to verify if no active subscription
  if (!user?.subscription || user.subscription.expiresAt <= new Date()) {
    return true;
  }

  try {
    const rwUser = await remnawave.getUserByTelegramId(telegramId);

    if (!rwUser) {
      // User was deleted from Remnawave panel — sync local DB
      const now = new Date();
      await db.subscription.update({
        where: { id: user.subscription.id },
        data: { status: "expired", expiresAt: now },
      });
      await db.user.update({
        where: { telegramId },
        data: { rwUuid: null, subscriptionUrl: null },
      });

      logger.info(
        { telegramId: telegramId.toString() },
        "User not found in Remnawave, subscription marked expired"
      );
      return false;
    }

    return true;
  } catch (error) {
    // API error — trust local DB (graceful degradation)
    logger.warn(
      { telegramId: telegramId.toString(), error: (error as Error).message },
      "Remnawave verification failed, trusting local DB"
    );
    return true;
  }
}
