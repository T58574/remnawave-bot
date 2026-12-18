// Format date to Moscow timezone (UTC+3)
export function formatDateMsk(date: Date): string {
  return date.toLocaleDateString("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// Format date with time to Moscow timezone
export function formatDateTimeMsk(date: Date): string {
  return date.toLocaleString("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Calculate days and hours left
export function getTimeLeft(expiresAt: Date): { daysLeft: number; hoursLeft: number } {
  const now = new Date();
  const diff = expiresAt.getTime() - now.getTime();

  if (diff <= 0) {
    return { daysLeft: 0, hoursLeft: 0 };
  }

  const daysLeft = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hoursLeft = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

  return { daysLeft, hoursLeft };
}
