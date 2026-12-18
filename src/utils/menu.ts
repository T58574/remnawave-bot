import { InlineKeyboard } from "grammy";
import { db } from "../db.js";
import { texts } from "../texts/ru.js";
import {
  startNewUserKeyboard,
  startActiveUserKeyboard,
  startExpiredUserKeyboard,
} from "../bot/keyboards/index.js";
import { formatDateMsk } from "./date.js";
import { verifySubscriptionWithPanel } from "./sync.js";

export interface MainMenuResult {
  text: string;
  keyboard: InlineKeyboard;
}

/**
 * Determines main menu text and keyboard based on user state.
 * Verifies subscription status with Remnawave panel.
 * Used in /start and back_to_start for consistency.
 */
export async function getMainMenuForUser(telegramId: number | bigint): Promise<MainMenuResult> {
  // Verify subscription is still valid in Remnawave
  await verifySubscriptionWithPanel(BigInt(telegramId));

  const user = await db.user.findUnique({
    where: { telegramId: BigInt(telegramId) },
    include: { subscription: true },
  });

  const now = new Date();

  if (user?.subscription) {
    if (user.subscription.expiresAt > now) {
      const expiresAt = formatDateMsk(user.subscription.expiresAt);
      return {
        text: texts.start.welcome.returning_active(expiresAt),
        keyboard: startActiveUserKeyboard(),
      };
    } else {
      const expiredAt = formatDateMsk(user.subscription.expiresAt);
      return {
        text: texts.start.welcome.returning_expired(expiredAt),
        keyboard: startExpiredUserKeyboard(),
      };
    }
  }

  const userCount = await db.user.count();
  return {
    text: texts.start.welcome.new(userCount),
    keyboard: startNewUserKeyboard(),
  };
}
