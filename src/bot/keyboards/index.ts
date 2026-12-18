import { InlineKeyboard } from "grammy";
import { texts } from "../../texts/ru.js";

// App store URLs
export const URLS = {
  // iOS - Happ
  happ_ios_ru: "https://apps.apple.com/ru/app/happ-proxy-utility-plus/id6746188973",
  happ_ios_global: "https://apps.apple.com/us/app/happ-proxy-utility/id6504287215",
  // Android - Happ
  happ_android: "https://play.google.com/store/apps/details?id=com.happproxy",
  // Windows
  happ_windows: "https://github.com/Happ-proxy/happ-desktop/releases/latest/download/setup-Happ.x64.exe",
  // macOS - Happ
  happ_macos_ru: "https://apps.apple.com/ru/app/happ-proxy-utility-plus/id6746188973",
  happ_macos_global: "https://apps.apple.com/us/app/happ-proxy-utility/id6504287215",
  // Linux
  happ_linux: "https://github.com/Happ-proxy/happ-desktop/releases/latest/download/Happ.linux.x64.deb",
  // Android TV
  happ_android_tv: "https://play.google.com/store/apps/details?id=com.happproxy",
};

// /start - New user (single CTA — less choice = more conversion)
export const startNewUserKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.tryFree, "activate_trial").row()
    .text(texts.buttons.howItWorks, "how_it_works");

// /start - Returning user with active subscription
export const startActiveUserKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.status, "status")
    .text(texts.buttons.getLink, "get_subscription_link").row()
    .text(texts.buttons.invite, "invite")
    .text(texts.buttons.setupInstructions, "setup_instructions").row()
    .text(texts.buttons.subscribe, "pay")
    .text(texts.buttons.help, "support");

// /start - Returning user with expired subscription
export const startExpiredUserKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.extend, "pay").row()
    .text(texts.buttons.invite, "invite")
    .text(texts.buttons.help, "support");

// Platform selection — phone-first (90%+ of 14-25 audience)
export const platformKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.ios, "platform_ios")
    .text(texts.buttons.android, "platform_android").row()
    .text(texts.buttons.otherDevice, "platform_other").row()
    .text(texts.buttons.backToMenu, "back_to_start");

// Platform selection — other devices (Windows, macOS, Linux, Android TV)
export const platformOtherKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.windows, "platform_windows")
    .text(texts.buttons.macos, "platform_macos").row()
    .text(texts.buttons.linux, "platform_linux")
    .text(texts.buttons.androidTv, "platform_android_tv").row()
    .text(texts.buttons.back, "select_platform");

// iOS instructions
export const iosInstructionsKeyboard = () =>
  new InlineKeyboard()
    .url(texts.buttons.downloadHappIosRu, URLS.happ_ios_ru)
    .url(texts.buttons.downloadHappIosGlobal, URLS.happ_ios_global).row()
    .text(texts.buttons.copyLink, "copy_subscription_link").row()
    .text(texts.buttons.connected, "confirm_connected").row()
    .text(texts.buttons.notWorking, "help_connection")
    .text(texts.buttons.back, "select_platform");

// Android instructions
export const androidInstructionsKeyboard = () =>
  new InlineKeyboard()
    .url(texts.buttons.downloadHappAndroid, URLS.happ_android).row()
    .text(texts.buttons.copyLink, "copy_subscription_link").row()
    .text(texts.buttons.connected, "confirm_connected").row()
    .text(texts.buttons.notWorking, "help_connection")
    .text(texts.buttons.back, "select_platform");

// Windows instructions
export const windowsInstructionsKeyboard = () =>
  new InlineKeyboard()
    .url(texts.buttons.downloadHappWindows, URLS.happ_windows).row()
    .text(texts.buttons.copyLink, "copy_subscription_link").row()
    .text(texts.buttons.connected, "confirm_connected").row()
    .text(texts.buttons.notWorking, "help_connection")
    .text(texts.buttons.back, "select_platform");

// macOS instructions
export const macosInstructionsKeyboard = () =>
  new InlineKeyboard()
    .url(texts.buttons.downloadHappMacRu, URLS.happ_macos_ru)
    .url(texts.buttons.downloadHappMacGlobal, URLS.happ_macos_global).row()
    .text(texts.buttons.copyLink, "copy_subscription_link").row()
    .text(texts.buttons.connected, "confirm_connected").row()
    .text(texts.buttons.notWorking, "help_connection")
    .text(texts.buttons.back, "select_platform");

// Linux instructions
export const linuxInstructionsKeyboard = () =>
  new InlineKeyboard()
    .url(texts.buttons.downloadHappLinux, URLS.happ_linux).row()
    .text(texts.buttons.copyLink, "copy_subscription_link").row()
    .text(texts.buttons.connected, "confirm_connected").row()
    .text(texts.buttons.notWorking, "help_connection")
    .text(texts.buttons.back, "select_platform");

// Android TV instructions
export const androidTvInstructionsKeyboard = () =>
  new InlineKeyboard()
    .url(texts.buttons.downloadHappAndroidTv, URLS.happ_android_tv).row()
    .text(texts.buttons.copyLink, "copy_subscription_link").row()
    .text(texts.buttons.connected, "confirm_connected").row()
    .text(texts.buttons.notWorking, "help_connection")
    .text(texts.buttons.back, "select_platform");

// After copying link
export const afterCopyLinkKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.connected, "confirm_connected").row()
    .text(texts.buttons.notWorking, "help_connection").row()
    .text(texts.buttons.backToMenu, "back_to_start");

// Traffic warning (80% used)
export const trafficWarningKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.extend, "pay").row()
    .text(texts.buttons.backToMenu, "back_to_start");

// Traffic exhausted (100% used)
export const trafficBoostKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.extend, "pay").row()
    .text(texts.buttons.backToMenu, "back_to_start");

// Help - Connection issues
export const helpConnectionKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.helpDownload, "help_download").row()
    .text(texts.buttons.helpPaste, "help_paste").row()
    .text(texts.buttons.helpConnect, "help_connect").row()
    .text(texts.buttons.writeSupport, "support_freetext").row()
    .text(texts.buttons.back, "support");

// Help - Detailed iOS
export const helpPasteIosKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.copyLink, "copy_subscription_link").row()
    .text(texts.buttons.itWorked, "confirm_connected").row()
    .text(texts.buttons.stillNotWorking, "support_freetext").row()
    .text(texts.buttons.back, "help_connection");

// Help - Detailed Android
export const helpPasteAndroidKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.copyLink, "copy_subscription_link").row()
    .text(texts.buttons.itWorked, "confirm_connected").row()
    .text(texts.buttons.stillNotWorking, "support_freetext").row()
    .text(texts.buttons.back, "help_connection");

// Help - Can't download iOS
export const helpDownloadIosKeyboard = () =>
  new InlineKeyboard()
    .url(texts.buttons.downloadHappIosRu, URLS.happ_ios_ru).row()
    .url(texts.buttons.downloadHappIosGlobal, URLS.happ_ios_global).row()
    .text(texts.buttons.needHelp, "support_freetext").row()
    .text(texts.buttons.back, "help_connection");

// Help - Can't download Android
export const helpDownloadAndroidKeyboard = () =>
  new InlineKeyboard()
    .url(texts.buttons.downloadHappAndroid, URLS.happ_android).row()
    .text(texts.buttons.needHelp, "support_freetext").row()
    .text(texts.buttons.back, "help_connection");

// Status - Trial
export const statusTrialKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.subscribe, "pay").row()
    .text(texts.buttons.invite, "invite")
    .text(texts.buttons.getLink, "get_subscription_link").row()
    .text(texts.buttons.help, "support")
    .text(texts.buttons.backToMenu, "back_to_start");

// Status - Active subscription
export const statusActiveKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.extendEarly, "pay").row()
    .text(texts.buttons.invite, "invite")
    .text(texts.buttons.getLink, "get_subscription_link").row()
    .text(texts.buttons.backToMenu, "back_to_start");

// Status - Expired
export const statusExpiredKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.extend, "pay").row()
    .text(texts.buttons.help, "support");

// Status - No subscription
export const statusNoSubKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.tryFree, "activate_trial").row()
    .text(texts.buttons.backToMenu, "back_to_start");

// Payment - Single plan offer (pay button + back)
export const subscriptionOfferKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.paySubscription, "pay_yookassa").row()
    .text(texts.buttons.back, "back_to_start");

// Legacy: redirect to single plan offer
export const paymentPricingKeyboard = () => subscriptionOfferKeyboard();
export const tariffSelectionKeyboard = () => subscriptionOfferKeyboard();

// Payment - Method selection (fallback when YooKassa unavailable)
export const paymentMethodSbpOnlyKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.writeSupport, "support_freetext").row()
    .text(texts.buttons.back, "back_to_start");

// Payment - YooKassa redirect
export const yookassaPaymentKeyboard = (paymentUrl: string) =>
  new InlineKeyboard()
    .url(texts.buttons.goToPayment, paymentUrl).row()
    .text(texts.buttons.checkPayment, "check_yookassa_payment").row()
    .text(texts.buttons.cancelPayment, "cancel_yookassa_payment");

// Payment - YooKassa canceled
export const yookassaCanceledKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.paySubscription, "pay_yookassa").row()
    .text(texts.buttons.writeSupport, "support_freetext").row()
    .text(texts.buttons.backToMenu, "back_to_start");

// Payment - Confirmation request (waiting for admin)
export const paymentConfirmationKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.status, "status").row()
    .text(texts.buttons.backToMenu, "back_to_start");

// Payment - Success
export const paymentSuccessKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.invite, "invite").row()
    .text(texts.buttons.status, "status");

// Payment - Issue
export const paymentIssueKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.helpNotConfirmed, "payment_not_confirmed").row()
    .text(texts.buttons.helpOther, "support_freetext").row()
    .text(texts.buttons.back, "pay");

// Referral - Main (one-tap share via Telegram native picker)
export const referralMainKeyboard = (shareUrl?: string) =>
  shareUrl
    ? new InlineKeyboard()
        .url(texts.buttons.shareReferral, shareUrl).row()
        .text(texts.buttons.status, "status")
    : new InlineKeyboard()
        .text(texts.buttons.shareReferral, "share_referral").row()
        .text(texts.buttons.status, "status");

// Referral - Reward notification
export const referralRewardKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.inviteMore, "invite");

// Funnel - Aha moment check
export const ahaCheckKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.ahaWorks, "aha_works").row()
    .text(texts.buttons.ahaIssue, "aha_issue").row()
    .text(texts.buttons.ahaLater, "aha_later");

// Funnel - Aha issue
export const ahaIssueKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.issueInstagram, "issue_instagram").row()
    .text(texts.buttons.issueSlow, "issue_slow").row()
    .text(texts.buttons.writeSupport, "support_freetext").row()
    .text(texts.buttons.backToMenu, "back_to_start");

// Funnel - Aha works
export const ahaWorksKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.subscribe, "pay").row()
    .text(texts.buttons.status, "status")
    .text(texts.buttons.backToMenu, "back_to_start");

// Funnel - Soft deadline
export const softDeadlineKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.subscribe, "pay").row()
    .text(texts.buttons.remindLater, "remind_later_6h");

// Funnel - Grace period
export const gracePeriodKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.extend, "pay").row()
    .text(texts.buttons.hasQuestions, "support");

// Funnel - Final push (discount)
export const finalPushKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.payMonthDiscount, "pay_month_discount").row()
    .text(texts.buttons.regularPrices, "pay");

// Error - Retry
export const errorRetryKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.retry, "retry_last_action").row()
    .text(texts.buttons.writeSupport, "support_freetext");

// Support - Entry
export const supportEntryKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.helpConnect, "help_connection").row()
    .text(texts.buttons.helpPayment, "help_payment").row()
    .text(texts.buttons.helpSlow, "help_slow").row()
    .text(texts.buttons.helpOther, "support_freetext").row()
    .text(texts.buttons.backToMenu, "back_to_start");

// Support - Confirmation (after help answer)
export const supportConfirmationKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.backToMenu, "back_to_start");

// Help - Main (FAQ) / "Как это работает?"
export const helpMainKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.tryFree, "activate_trial").row()
    .text(texts.buttons.backToMenu, "back_to_start");

// Already has trial
export const alreadyHasTrialKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.setupInstructions, "setup_instructions").row()
    .text(texts.buttons.status, "status");

// Already has subscription
export const alreadyHasSubscriptionKeyboard = () =>
  new InlineKeyboard()
    .text(texts.buttons.yesExtend, "pay").row()
    .text(texts.buttons.back, "back_to_start");

// Admin - Payment confirmation
export const adminPaymentKeyboard = (telegramId: number | bigint, planDays: number) =>
  new InlineKeyboard()
    .text(texts.admin.confirmButton, `admin_confirm_payment_${telegramId}_${planDays}`)
    .text(texts.admin.rejectButton, `admin_reject_payment_${telegramId}`);
