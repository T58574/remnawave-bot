import { Composer } from "grammy";

// Import all callbacks
import {
  activateTrialCallback,
  platformIosCallback,
  platformAndroidCallback,
  platformWindowsCallback,
  platformMacosCallback,
  platformLinuxCallback,
  platformAndroidTvCallback,
  platformOtherCallback,
  copySubscriptionLinkCallback,
  confirmConnectedCallback,
  getSubscriptionLinkCallback,
  setupInstructionsCallback,
  selectPlatformCallback,
} from "./trial.js";

import { statusCallback } from "./status.js";

import {
  payCallback,
  buySubscriptionCallback,
  payMonthDiscountCallback,
  paymentConfirmCallback,
  paymentIssueCallback,
  payYooKassaCallback,
  paySbpCallback,
  checkYooKassaPaymentCallback,
  cancelYooKassaPaymentCallback,
} from "./payment.js";

import {
  supportCallback,
  howItWorksCallback,
  helpConnectionCallback,
  helpDownloadCallback,
  helpPasteCallback,
  helpConnectCallback,
  helpPaymentCallback,
  helpSlowCallback,
  helpSbpCallback,
  paymentNotConfirmedCallback,
  supportFreetextCallback,
} from "./help.js";

import { inviteCallback, shareReferralCallback } from "./referral.js";

import {
  ahaWorksCallback,
  ahaIssueCallback,
  ahaLaterCallback,
  remindLater6hCallback,
  issueInstagramCallback,
  issueSlowCallback,
} from "./funnel.js";

import { backToStartCallback, retryLastActionCallback } from "./common.js";

// Create callback composer
export const callbackComposer = new Composer();

// Trial flow
callbackComposer.callbackQuery("activate_trial", activateTrialCallback);
callbackComposer.callbackQuery("platform_ios", platformIosCallback);
callbackComposer.callbackQuery("platform_android", platformAndroidCallback);
callbackComposer.callbackQuery("platform_windows", platformWindowsCallback);
callbackComposer.callbackQuery("platform_macos", platformMacosCallback);
callbackComposer.callbackQuery("platform_linux", platformLinuxCallback);
callbackComposer.callbackQuery("platform_android_tv", platformAndroidTvCallback);
callbackComposer.callbackQuery("platform_other", platformOtherCallback);
callbackComposer.callbackQuery("copy_subscription_link", copySubscriptionLinkCallback);
callbackComposer.callbackQuery("confirm_connected", confirmConnectedCallback);
callbackComposer.callbackQuery("get_subscription_link", getSubscriptionLinkCallback);
callbackComposer.callbackQuery("setup_instructions", setupInstructionsCallback);
callbackComposer.callbackQuery("select_platform", selectPlatformCallback);

// Status
callbackComposer.callbackQuery("status", statusCallback);

// Payment — single plan flow
callbackComposer.callbackQuery("pay", payCallback);
callbackComposer.callbackQuery("buy_subscription", buySubscriptionCallback);
callbackComposer.callbackQuery("pay_month_discount", payMonthDiscountCallback);
// Legacy callbacks — redirect to single plan
callbackComposer.callbackQuery("tariff_start", buySubscriptionCallback);
callbackComposer.callbackQuery("tariff_plus", buySubscriptionCallback);
callbackComposer.callbackQuery("tariff_vip", buySubscriptionCallback);
callbackComposer.callbackQuery("tariff_luxury", buySubscriptionCallback);
callbackComposer.callbackQuery("pay_start_month", buySubscriptionCallback);
callbackComposer.callbackQuery("pay_start_quarter", buySubscriptionCallback);
callbackComposer.callbackQuery("pay_plus_month", buySubscriptionCallback);
callbackComposer.callbackQuery("pay_plus_quarter", buySubscriptionCallback);
callbackComposer.callbackQuery("pay_vip_month", buySubscriptionCallback);
callbackComposer.callbackQuery("pay_vip_quarter", buySubscriptionCallback);
callbackComposer.callbackQuery("pay_luxury_month", buySubscriptionCallback);
callbackComposer.callbackQuery("pay_luxury_quarter", buySubscriptionCallback);
// Payment methods
callbackComposer.callbackQuery("pay_yookassa", payYooKassaCallback);
callbackComposer.callbackQuery("pay_sbp", paySbpCallback);
callbackComposer.callbackQuery("check_yookassa_payment", checkYooKassaPaymentCallback);
callbackComposer.callbackQuery("cancel_yookassa_payment", cancelYooKassaPaymentCallback);
// Payment confirmation (SBP flow)
callbackComposer.callbackQuery("payment_confirm", paymentConfirmCallback);
callbackComposer.callbackQuery("payment_issue", paymentIssueCallback);

// Help & Support
callbackComposer.callbackQuery("support", supportCallback);
callbackComposer.callbackQuery("how_it_works", howItWorksCallback);
callbackComposer.callbackQuery("help_connection", helpConnectionCallback);
callbackComposer.callbackQuery("help_download", helpDownloadCallback);
callbackComposer.callbackQuery("help_paste", helpPasteCallback);
callbackComposer.callbackQuery("help_connect", helpConnectCallback);
callbackComposer.callbackQuery("help_payment", helpPaymentCallback);
callbackComposer.callbackQuery("help_slow", helpSlowCallback);
callbackComposer.callbackQuery("help_sbp", helpSbpCallback);
callbackComposer.callbackQuery("payment_not_confirmed", paymentNotConfirmedCallback);
callbackComposer.callbackQuery("support_freetext", supportFreetextCallback);

// Referral
callbackComposer.callbackQuery("invite", inviteCallback);
callbackComposer.callbackQuery("share_referral", shareReferralCallback);

// Funnel
callbackComposer.callbackQuery("aha_works", ahaWorksCallback);
callbackComposer.callbackQuery("aha_issue", ahaIssueCallback);
callbackComposer.callbackQuery("aha_later", ahaLaterCallback);
callbackComposer.callbackQuery("remind_later_6h", remindLater6hCallback);
callbackComposer.callbackQuery("issue_instagram", issueInstagramCallback);
callbackComposer.callbackQuery("issue_slow", issueSlowCallback);

// Common
callbackComposer.callbackQuery("back_to_start", backToStartCallback);
callbackComposer.callbackQuery("retry_last_action", retryLastActionCallback);
