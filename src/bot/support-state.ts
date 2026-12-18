// In-memory хранилище для состояния "ожидание сообщения в поддержку"
// Короткоживущее состояние — если бот перезапустится, юзер просто нажмёт кнопку снова

const awaitingSupportMessage = new Map<number, { chatId: number; timestamp: number }>();

// TTL для состояния (10 минут)
const STATE_TTL_MS = 10 * 60 * 1000;

export function setAwaitingSupport(telegramId: number, chatId: number): void {
  awaitingSupportMessage.set(telegramId, { chatId, timestamp: Date.now() });
}

export function isAwaitingSupport(telegramId: number): boolean {
  const state = awaitingSupportMessage.get(telegramId);
  if (!state) return false;

  // Проверяем TTL
  if (Date.now() - state.timestamp > STATE_TTL_MS) {
    awaitingSupportMessage.delete(telegramId);
    return false;
  }

  return true;
}

export function clearAwaitingSupport(telegramId: number): void {
  awaitingSupportMessage.delete(telegramId);
}

export function getAwaitingSupportChatId(telegramId: number): number | null {
  const state = awaitingSupportMessage.get(telegramId);
  return state?.chatId ?? null;
}
