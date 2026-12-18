import { InlineKeyboard } from "grammy";
import { texts } from "../../texts/ru.js";

const t = texts.admin.panel.buttons;

// Main admin menu
export const adminMainKeyboard = () =>
  new InlineKeyboard()
    .text(t.metrics, "admin_metrics").row()
    .text(t.payments, "admin_payments").row()
    .text(t.users, "admin_users").row()
    .text(t.broadcast, "admin_broadcast").row()
    .text(t.system, "admin_system");

// Metrics period selection
export const adminMetricsKeyboard = () =>
  new InlineKeyboard()
    .text(t.metricsToday, "admin_metrics_today")
    .text(t.metrics7d, "admin_metrics_7d")
    .text(t.metrics30d, "admin_metrics_30d").row()
    .text(t.backToAdmin, "admin_back");

// After viewing metrics
export const adminMetricsBackKeyboard = () =>
  new InlineKeyboard()
    .text(t.metricsToday, "admin_metrics_today")
    .text(t.metrics7d, "admin_metrics_7d")
    .text(t.metrics30d, "admin_metrics_30d").row()
    .text(t.backToAdmin, "admin_back");

// Payments submenu
export const adminPaymentsKeyboard = () =>
  new InlineKeyboard()
    .text(t.pendingPayments, "admin_pending_payments").row()
    .text(t.paymentHistory, "admin_payment_history").row()
    .text(t.backToAdmin, "admin_back");

// Pending payment actions
export const adminPendingPaymentKeyboard = (telegramId: bigint, planDays: number) =>
  new InlineKeyboard()
    .text(t.confirmPayment, `admin_confirm_payment_${telegramId}_${planDays}`)
    .text(t.rejectPayment, `admin_reject_payment_${telegramId}`);

// Back to payments
export const adminPaymentsBackKeyboard = () =>
  new InlineKeyboard()
    .text(t.back, "admin_payments");

// Users submenu
export const adminUsersKeyboard = () =>
  new InlineKeyboard()
    .text(t.searchUser, "admin_search_user").row()
    .text(t.backToAdmin, "admin_back");

// User card actions
export const adminUserCardKeyboard = (telegramId: bigint, isBlocked: boolean) =>
  new InlineKeyboard()
    .text(t.addDays, `admin_add_days_${telegramId}`).row()
    .text(
      isBlocked ? t.unblockUser : t.blockUser,
      isBlocked ? `admin_unblock_${telegramId}` : `admin_block_${telegramId}`
    )
    .text(t.writeUser, `admin_write_${telegramId}`).row()
    .text(t.back, "admin_users");

// Add days options
export const adminAddDaysKeyboard = (telegramId: bigint) =>
  new InlineKeyboard()
    .text(t.add7days, `admin_add_days_confirm_${telegramId}_7`)
    .text(t.add30days, `admin_add_days_confirm_${telegramId}_30`)
    .text(t.add90days, `admin_add_days_confirm_${telegramId}_90`).row()
    .text(t.cancel, `admin_user_${telegramId}`);

// Broadcast segments
export const adminBroadcastKeyboard = () =>
  new InlineKeyboard()
    .text(texts.admin.panel.broadcastSegments.trial, "admin_broadcast_trial").row()
    .text(texts.admin.panel.broadcastSegments.expired, "admin_broadcast_expired").row()
    .text(texts.admin.panel.broadcastSegments.expiringSoon, "admin_broadcast_expiring").row()
    .text(texts.admin.panel.broadcastSegments.active, "admin_broadcast_active").row()
    .text(texts.admin.panel.broadcastSegments.all, "admin_broadcast_all").row()
    .text(t.backToAdmin, "admin_back");

// Broadcast confirm
export const adminBroadcastConfirmKeyboard = (segment: string) =>
  new InlineKeyboard()
    .text(t.confirmBroadcast, `admin_broadcast_send_${segment}`).row()
    .text(t.cancel, "admin_broadcast");

// System status
export const adminSystemKeyboard = () =>
  new InlineKeyboard()
    .text(t.backToAdmin, "admin_back");

// Generic back to admin
export const adminBackKeyboard = () =>
  new InlineKeyboard()
    .text(t.backToAdmin, "admin_back");
