import { pricing } from "../config.js";

export const texts = {
  // Micro-interactions
  indicators: {
    loading: "⏳",
    success: "✅",
    error: "❌",
    copied: "📋",
    notification: "🔔",
    tip: "💡",
    gift: "🎁",
    quick: "⚡",
  },

  // Toast notifications (answerCallbackQuery)
  toasts: {
    pleaseWait: "Секунду...",
    error: "Упс, попробуй ещё раз",
    linkBelow: "Ссылка ниже 👇",
    great: "Летс гоу! 🔥",
    confirmed: "Подтверждено!",
    rejected: "Отклонено",
    tryAgain: "Попробуй ещё раз!",
    remindLater: "Ок, напомню позже!",
    remind6h: "Ок, через 6 часов напишу!",
  },

  // /start command
  start: {
    welcome: {
      new: (userCount?: number) => {
        const socialProof = userCount && userCount >= 100
          ? `\n👥 Нас уже ${userCount >= 1000 ? Math.floor(userCount / 100) * 100 + "+" : Math.floor(userCount / 10) * 10 + "+"}`
          : "";

        return `Йо! 👋

Reels, Shorts, TikTok, Discord — всё снова летает.
VPN — быстрый доступ ко всему, что заблочили.${socialProof}

🎁 ${pricing.trialDays} день бесплатно — без карты, без регистрации
⚡ Настройка за 2 минуты
💬 Поддержка — на связи 24/7`;
      },

      returning_active: (expiresAt: string) => `С возвращением! 👋

✅ Подписка активна до ${expiresAt}

Всё работает. Кинь ссылку другу — оба получите +${pricing.referralBonusDays} дней.`,

      returning_expired: (expiredAt: string) => `Эй! 👋

Подписка закончилась ${expiredAt}.

Reels не грузятся, Shorts буферят... Продли — и через 30 сек всё снова будет летать.`,

      referral: `Привет! 👋

Тебя позвал друг — значит, знаешь куда попал 😉

🎁 ${pricing.trialDays} день бесплатно — просто попробуй
⚡ Настроишь за 2 минуты
🎁 +${pricing.referralBonusDays + pricing.firstPurchaseBonusDays} бонусных дней к первой подписке

Твой друг тоже получит +${pricing.referralBonusDays} дней.`,
    },

    howItWorks: `❓ Как это работает?

Три шага — проще некуда:

1️⃣ Скачай приложение Happ (бесплатно)
2️⃣ Скопируй ссылку из бота
3️⃣ Вставь в Happ — done!

Дальше всё работает само. Обновления подтягиваются автоматически.`,
  },

  // Trial activation
  trial: {
    preparing: "⏳ Настраиваю доступ...",
    ready: `✅ Готово! Осталось подключиться.

Какое у тебя устройство?`,

    instructions: {
      ios: `📱 Настройка для iPhone

Три простых шага:

1️⃣ Скачай Happ
   👉 Жми кнопку ниже
   💡 Если не качается — попробуй версию Global

2️⃣ Скопируй ссылку подключения
   👉 Жми «Скопировать ссылку» ниже

3️⃣ Открой Happ → вставь ссылку
   👉 Приложение всё подхватит само

Готово! Включай подключение и наслаждайся 🔥`,

      android: `📱 Настройка для Android

Три простых шага:

1️⃣ Скачай Happ
   👉 Жми кнопку ниже

2️⃣ Скопируй ссылку подключения
   👉 Жми «Скопировать ссылку» ниже

3️⃣ Открой Happ → вставь ссылку
   👉 Приложение всё подхватит само

Готово! Включай подключение и наслаждайся 🔥`,

      windows: `💻 Настройка для Windows

1️⃣ Скачай Happ для Windows
   👉 Жми кнопку ниже

2️⃣ Установи — просто запусти скачанный файл

3️⃣ Скопируй ссылку подключения и вставь в Happ

Готово! Включай и пользуйся 🔥`,

      macos: `💻 Настройка для macOS

1️⃣ Скачай Happ из App Store
   👉 Жми кнопку ниже
   💡 Если не качается — попробуй версию Global

2️⃣ Скопируй ссылку подключения
   👉 Жми «Скопировать ссылку» ниже

3️⃣ Открой Happ → вставь ссылку

Готово! Включай и пользуйся 🔥`,

      linux: `🐧 Настройка для Linux

1️⃣ Скачай Happ для Linux (.deb)
   👉 Жми кнопку ниже

2️⃣ Установи пакет
   👉 sudo dpkg -i Happ.linux.x64.deb

3️⃣ Скопируй ссылку подключения и вставь в Happ

Готово! 🔥`,

      androidTv: `📺 Настройка для Android TV

1️⃣ Найди Happ в Google Play на телевизоре
   👉 Или скачай по ссылке ниже

2️⃣ Скопируй ссылку подключения на телефоне

3️⃣ Введи ссылку в Happ на ТВ
   💡 Можно через QR-код — так быстрее

Готово! 🔥`,

      iosDetailed: `📱 Подробная инструкция для iPhone

Шаг 1: Скачай Happ
👉 Жми кнопку скачивания ниже
👉 Если App Store не даёт — выбери версию Global

Шаг 2: Скопируй ссылку
👉 Жми «📋 Скопировать ссылку» ниже

Шаг 3: Добавь подключение
👉 Открой Happ
👉 Вставь ссылку
👉 Конфигурация добавится сама

Шаг 4: Подключись
👉 Включи переключатель
👉 Первый раз спросит разрешение — жми «Разрешить»

✅ Готово! Открывай Insta и проверяй 🔥`,

      androidDetailed: `📱 Подробная инструкция для Android

Шаг 1: Скачай Happ
👉 Жми кнопку скачивания ниже
👉 Или найди «Happ» в Google Play

Шаг 2: Скопируй ссылку
👉 Жми «📋 Скопировать ссылку» ниже

Шаг 3: Добавь подключение
👉 Открой Happ
👉 Вставь ссылку
👉 Конфигурация добавится сама

Шаг 4: Подключись
👉 Включи переключатель
👉 Выскочит окно — жми «ОК»

✅ Готово! Открывай Insta и проверяй 🔥`,
    },

    subscriptionLink: (url: string) => `🔗 Твоя ссылка:

\`${url}\`

👆 Тапни, чтобы скопировать → вставь в Happ.

💡 Ссылка обновляется сама — больше ничего делать не нужно.`,

    connected: (expiresAt: string) => `🔥 Ты подключён!

Бесплатный доступ до ${expiresAt}.

Проверяй прямо сейчас:
• Reels в Instagram — должны грузиться
• Shorts на YouTube — без буфера
• TikTok — летает
• Discord — работает

Скоро спрошу, как дела 👋`,

    helpConnection: `🤔 Давай разберёмся!

Что именно не получается?`,

    cantDownloadIos: `📥 Не качается из App Store?

Попробуй другую версию:

🇷🇺 Happ Plus (RU) — для российского App Store
🌍 Happ (Global) — для других регионов

Если оба не работают:
1. Смени регион Apple ID на Казахстан или США
2. Скачай Happ
3. Верни регион обратно

💡 Обе версии одинаковые, разница только в магазине.`,

    cantDownloadAndroid: `📥 Не качается из Play Store?

Скачай напрямую:

1. Зайди на happ.su
2. Скачай APK
3. Разреши установку из неизвестных источников
4. Установи

💡 Это безопасно — Happ официальное приложение.`,
  },

  // Status
  status: {
    trial: (daysLeft: number, hoursLeft: number, expiresAt: string, usedMB: number, limitMB?: number) => {
      const usedGB = Math.round(usedMB / 1024 * 10) / 10;
      const limitGB = limitMB ? Math.round(limitMB / 1024) : pricing.trialTrafficLimitGB;

      return `🎁 Бесплатный период

📅 До: ${expiresAt} (${daysLeft > 0 ? `${daysLeft} дн. ${hoursLeft} ч.` : `${hoursLeft} ч.`})
📈 Трафик: ${usedGB} из ${limitGB} ГБ

Нравится? Бери подписку — доступ не прервётся.`;
    },

    trafficLimitReached: `⚠️ Трафик закончился

Бесплатные ${pricing.trialTrafficLimitGB} ГБ — всё.

Бери подписку — ${pricing.plan.trafficLimitGB} ГБ за ${pricing.plan.month}₽/мес.`,

    active: (
      daysLeft: number,
      expiresAt: string,
      usedMB: number,
      limitMB?: number
    ) => {
      const trafficLine = limitMB && limitMB > 0
        ? `📈 Трафик: ${Math.round(usedMB / 1024)} из ${Math.round(limitMB / 1024)} ГБ`
        : `📈 Трафик: ${Math.round(usedMB / 1024)} ГБ использовано`;

      return `🚀 ${pricing.plan.name} — активна

⏰ ${daysLeft} дн. осталось (до ${expiresAt})
${trafficLine}
📱 До ${pricing.plan.deviceLimit} устройств

Кинь ссылку другу — оба получите +${pricing.referralBonusDays} дней 🎁`;
    },

    expired: (expiredAt: string) => `❌ Подписка истекла ${expiredAt}

Reels, Shorts, TikTok — снова не открываются.
Продли — и через 30 сек всё полетит.`,

    none: `У тебя пока нет подписки.

🎁 Попробуй бесплатно ${pricing.trialDays} день — без карты, без заморочек.`,
  },

  payment: {
    // Single plan offer screen
    subscriptionOffer: `🚀 Подписка ${pricing.plan.name}

✓ ${pricing.plan.trafficLimitGB} ГБ в месяц — хватит на всё
✓ До ${pricing.plan.deviceLimit} устройств
✓ Instagram, YouTube, TikTok, Discord — без ограничений

${pricing.plan.month}₽/мес — оплата картой или СБП.
Подписка активируется моментально.`,

    confirmationRequest: `✅ Принял!

Кинь скриншот чека или подтверждения перевода.

Передам админу — подписку активируем в течение 15 минут (обычно быстрее).`,

    success: (expiresAt: string) => `✅ Подписка активна до ${expiresAt}!

Спасибо, что с нами 🤙

💡 Зови друзей — получишь +${pricing.referralBonusDays} дней за каждого.`,

    issue: `❓ Что случилось?`,

    paymentMethodSelection: (planName: string, amount: number) => `${planName} — ${amount}₽

Оплата картой или СБП через защищённую страницу.
Подписка активируется моментально.`,

    yookassaRedirect: `Жми кнопку — откроется страница оплаты.

После оплаты возвращайся сюда — подписка подключится в течение минуты.`,

    yookassaSuccess: (expiresAt: string) => `✅ Оплата прошла! Подписка до ${expiresAt}.

Спасибо, что с нами 🤙

💡 Зови друзей — получишь +${pricing.referralBonusDays} дней за каждого.`,

    yookassaCanceled: (reason?: string) => `❌ Платёж не прошёл${reason ? `: ${reason}` : ""}

Попробуй ещё раз или напиши в поддержку.`,

    yookassaPending: `⏳ Ждём подтверждение...

Уже оплатил? Подожди минутку — всё подключится само.`,

    trafficWarning: (usedGB: number, limitGB: number, percent: number) => `⚠️ Трафик заканчивается

Использовано ${usedGB} из ${limitGB} ГБ (${percent}%).

Когда закончится — доступ встанет на паузу до конца периода.
Продли подписку, чтобы обнулить счётчик.`,

    trafficExhausted: (expiresAt: string) => `🚫 Трафик закончился

${pricing.plan.trafficLimitGB} ГБ за этот период — всё.

Продли подписку — лимит обновится.
Или подожди до ${expiresAt} — счётчик сбросится сам.`,
  },

  // Referral
  referral: {
    main: (link: string, invitedCount: number, _earnedDays: number) => {
      const goal = 3;
      const progress = invitedCount % goal;
      const completedMonths = Math.floor(invitedCount / goal);
      const filled = invitedCount === 0 ? 0 : progress === 0 && completedMonths > 0 ? 10 : Math.round((progress / goal) * 10);
      const bar = "▰".repeat(filled) + "▱".repeat(10 - filled);

      let progressLine: string;
      if (invitedCount === 0) {
        progressLine = `${bar} 0/${goal} — позови друзей!`;
      } else if (progress === 0 && completedMonths > 0) {
        progressLine = `${bar} ${goal}/${goal} — бесплатный месяц получен! 🏆`;
      } else {
        progressLine = `${bar} ${progress}/${goal} — ещё ${goal - progress}!`;
      }

      return `🎁 Зови друзей — оба получите бонус!

Твоя ссылка:
\`${link}\`

За каждого друга:
+${pricing.referralBonusDays} дней тебе и +${pricing.referralBonusDays} дней другу

🎯 До бесплатного месяца:
${progressLine}`;
    },

    shareText: (link: string) => `Юзаю VPN — Reels, Shorts, TikTok, Discord снова работают. Быстро и стабильно.

Попробуй ${pricing.trialDays} день бесплатно: ${link}`,

    reward: (friendUsername: string, newExpiresAt: string) => `🎉 @${friendUsername} оформил подписку!

+${pricing.referralBonusDays} дней тебе 🔥
📅 Подписка до: ${newExpiresAt}

Зови ещё — каждый друг = +${pricing.referralBonusDays} дней.`,

    sharePrefix: (shareText: string) => `📤 Кинь это друзьям:\n\n${shareText}`,
  },

  // Funnel messages
  funnel: {
    ahaCheck: `👋 Ну как, зашло?

Попробовал открыть Insta или YouTube?`,

    ahaWorks: `🔥 Круто!

Теперь знаешь, как работает VPN.

Подписка — ${pricing.plan.month}₽/мес за ${pricing.plan.trafficLimitGB} ГБ. Хватает на всё.`,

    ahaIssue: `😕 Щас разберёмся!

Что именно не получается?`,

    softDeadline: `⏰ Бесплатный доступ скоро закончится

Всё же работало норм — зачем терять?

🚀 ${pricing.plan.name} — всего ${pricing.plan.month}₽/мес`,

    gracePeriod: `Бесплатный период закончился.

Подключение на паузе, но настройки на месте — продли и через 30 сек всё снова полетит.`,

    finalPush: `🎁 Последний шанс со скидкой!

Первый месяц: ${pricing.monthWithDiscount}₽ вместо ${pricing.plan.month}₽ (−${pricing.firstMonthDiscount}%)

⏳ Через 48 часов — обычная цена.`,

    lastMessage: `Если что — просто напиши /start.

Всегда на связи 👋`,

    remindLater2h: "👌 Ок, напишу через пару часов!",
    remindLater6h: "👌 Лады, через 6 часов напомню!",

    remind2hMessage: `👋 Напоминаю!

Хотел попробовать подключение — как дела?`,

    remind6hMessage: `👋 Как там с настройкой?

Если что-то не получается — пиши, помогу!`,
  },

  // Errors
  errors: {
    generic: `Что-то сломалось. Попробуй ещё раз.

Если повторяется — пиши в поддержку, разберёмся.`,

    serviceUnavailable: `Сервис временно прилёг — уже чиним.

Попробуй через пару минут.`,

    yookassaUnavailable: `😔 Оплата временно недоступна

Попробуй позже или напиши в поддержку.`,

    sbpDisabled: `ℹ️ Прямой перевод временно недоступен

Используй оплату картой.`,

    rateLimit: (seconds: number) => `⏳ Полегче)

Подожди ${seconds} сек и попробуй снова.`,

    alreadyHasTrial: (expiresAt: string) => `ℹ️ У тебя уже есть бесплатный период

Активен до: ${expiresAt}

Нужна помощь с настройкой? Жми кнопку ниже.`,

    alreadyHasSubscription: (expiresAt: string) => `✅ У тебя уже есть подписка

До: ${expiresAt}

Хочешь продлить заранее?`,

    invalidReferral: `⚠️ Ссылка не работает

Но не парься! Можешь попробовать и так:

🎁 ${pricing.trialDays} день бесплатно — без карты и заморочек.`,
  },

  // Buttons
  buttons: {
    tryFree: "🎁 Попробовать бесплатно",
    buyNow: "💳 Оформить подписку",
    howItWorks: "❓ Как это работает",
    help: "💬 Помощь",
    status: "📊 Мой статус",
    subscribe: "💳 Оформить подписку",
    extend: "🔄 Продлить",
    extendEarly: "📆 Продлить заранее",
    invite: "🎁 Позвать друга",
    getLink: "🔗 Ссылка подключения",
    copyLink: "📋 Скопировать ссылку",
    connected: "✅ Готово, подключился!",
    notWorking: "❓ Не получается",
    retry: "🔄 Ещё раз",
    back: "↩️ Назад",
    writeSupport: "💬 Написать в поддержку",

    // Platforms
    ios: "🍎 iPhone",
    android: "🤖 Android",
    windows: "💻 Windows",
    macos: "🍎 macOS",
    linux: "🐧 Linux",
    androidTv: "📺 Android TV",
    otherDevice: "💻 Другое устройство",

    // Apps - iOS
    downloadHappIosRu: "📥 Happ Plus (RU)",
    downloadHappIosGlobal: "🌍 Happ (Global)",

    // Apps - Android
    downloadHappAndroid: "📥 Скачать Happ",

    // Apps - Desktop
    downloadHappWindows: "💻 Скачать для Windows",
    downloadHappMacRu: "📥 Happ Plus (macOS RU)",
    downloadHappMacGlobal: "🌍 Happ (macOS Global)",
    downloadHappLinux: "🐧 Скачать для Linux",

    // Apps - TV
    downloadHappAndroidTv: "📺 Happ для Android TV",

    // Single plan payment
    paySubscription: `💳 Оплатить ${pricing.plan.month}₽`,

    // Legacy (для funnel)
    payMonthDiscount: `🎁 Забрать за ${pricing.monthWithDiscount}₽`,
    iPaid: "✅ Я оплатил",
    paymentIssue: "❓ Проблема с оплатой",
    regularPrices: "💳 Обычная цена",

    // Payment method buttons
    payOnline: "💳 Оплатить картой",
    goToPayment: "💳 К оплате",
    checkPayment: "🔄 Проверить оплату",
    cancelPayment: "❌ Отмена",

    // Aha moment
    ahaWorks: "✅ Да, работает!",
    ahaIssue: "😕 Что-то не так",
    ahaLater: "⏳ Щас попробую",
    remindLater: "⏳ Напомни позже",

    // Referral
    shareReferral: "📤 Кинуть ссылку другу",
    inviteMore: "🎁 Позвать ещё",

    // Help
    helpDownload: "📥 Не могу скачать",
    helpPaste: "📋 Куда вставить ссылку?",
    helpConnect: "▶️ Не подключается",
    helpPayment: "💳 Вопрос по оплате",
    helpSlow: "🐌 Тормозит",
    helpOther: "💬 Другое",
    helpSbp: "🏦 Проблема с СБП",
    helpNotConfirmed: "💸 Оплатил, но ничего",

    // Issues
    issueInstagram: "🔄 Insta не грузится",
    issueSlow: "🐌 Тормозит",

    // Misc
    setupInstructions: "📱 Инструкция",
    yesExtend: "📆 Да, продлить",
    hasQuestions: "❓ Есть вопросы",
    itWorked: "✅ Получилось!",
    stillNotWorking: "💬 Всё равно не работает",
    needHelp: "💬 Нужна помощь",

    // Navigation
    backToMenu: "↩️ В меню",
  },

  // Help
  help: {
    main: `❓ Частые вопросы

🔹 Как работает?
Скачиваешь Happ → кидаешь ссылку из бота → всё.

🔹 Безопасно?
Да. Логов не храним. Соединение зашифровано.

🔹 Перестало работать?
Переподключись в Happ. Не помогло — пиши в поддержку.

🔹 Как продлить?
Жми «Оформить подписку» → оплати картой.

🔹 Не понравилось?
Возврат 7 дней — без вопросов. Пиши в поддержку.`,

    support: {
      entry: `💬 Помощь

Выбери тему или напиши свой вопрос:`,

      freeText: `💬 Напиши свой вопрос

Передам в поддержку. Обычно отвечаем в течение часа.`,

      confirmation: `✅ Отправлено!

Ответим как можно скорее — обычно в течение часа.`,
    },

    slow: `🐌 Тормозит?

Попробуй по порядку:

1️⃣ Переподключись в Happ
   👉 Выключи и включи соединение

2️⃣ Перезапусти Happ
   👉 Закрой полностью и открой заново

3️⃣ Проверь свой интернет
   👉 Выключи Happ и проверь скорость без него

4️⃣ Закрой лишнее
   👉 Загрузки, обновления, стримы жрут скорость

5️⃣ Попробуй Wi-Fi вместо мобильной сети

6️⃣ Перезагрузи телефон

Ничего не помогает? Пиши в поддержку — разберёмся.`,

    connect: `🔧 Чекни:

1. Happ открыт?
2. Жми большую кнопку ▶️ в центре
3. Если просит разрешение — жми «Разрешить» / «ОК»
4. Подожди 5-10 секунд

Не помогло — пиши в поддержку.`,

    payment: `💳 По оплате

🔹 Как оплатить?
Жми «Оформить подписку» → «Оплатить» → откроется страница.

🔹 Когда активируется?
Сразу после оплаты, в течение минуты.

🔹 Можно криптой?
Пока нет, но скоро добавим.

Другой вопрос?`,

    sbp: `🏦 Проблемы с СБП

Прямой перевод временно недоступен.
Используй оплату картой.

Не получается — пиши в поддержку.`,

    notConfirmed: `💸 Оплатил, но ничего не пришло?

Кинь скриншот чека сюда — проверим и активируем.

Обычно отвечаем в течение часа.`,
  },

  // Issue troubleshooting
  issues: {
    instagram: `🔄 Insta не открывается?

Попробуй:

1️⃣ Проверь Happ
   👉 Подключение включено? Переключатель активен?

2️⃣ Перезапусти Instagram
   👉 Закрой полностью и открой заново

3️⃣ Очисти кэш
   👉 Настройки → Приложения → Instagram → Очистить кэш

4️⃣ Переподключись в Happ
   👉 Выключи и включи соединение

Ничего не работает? Пиши в поддержку.`,
  },

  // Admin messages
  admin: {
    newPayment: (username: string | null, telegramId: number | bigint, planName: string, amount: number) =>
      `💳 Новая оплата

👤 Пользователь: @${username ?? "unknown"} (${telegramId})
📅 Тариф: ${planName}
💰 Сумма: ${amount}₽

Подтвердить активацию?`,

    confirmButton: "✅ Подтвердить",
    rejectButton: "❌ Отклонить",

    userNotFound: "Пользователь не найден",
    paymentConfirmed: (username: string | null, telegramId: number | bigint, expiresAt: string) =>
      `✅ Оплата подтверждена для ${username ?? telegramId}. Подписка до ${expiresAt}`,
    paymentRejected: (username: string | null, telegramId: number | bigint) =>
      `❌ Оплата отклонена для ${username ?? telegramId}`,
    rejectionNotice: "❌ Оплата не подтверждена. Если ты перевёл деньги, напиши в поддержку.",

    // Admin panel
    panel: {
      main: `⚙️ Админ-панель

Выбери раздел:`,

      metrics: (period: string, data: {
        newUsers: number;
        trialActivated: number;
        trialRate: number;
        paidUsers: number;
        conversionRate: number;
        pendingPayments: number;
        confirmedPayments: number;
        revenue: number;
        referralsCreated: number;
        referralsPaid: number;
      }) => `📊 Метрики за ${period}

👥 Пользователи
├ Новые: ${data.newUsers}
├ Активировали триал: ${data.trialActivated} (${data.trialRate}%)
└ Оплатили: ${data.paidUsers} (${data.conversionRate}% от триала)

💰 Платежи
├ Подтверждено: ${data.confirmedPayments}
├ Выручка: ${data.revenue} ₽
└ Ожидают: ${data.pendingPayments}

🔗 Рефералы
├ Приглашено: ${data.referralsCreated}
└ Из них оплатили: ${data.referralsPaid}`,

      pendingPayments: (count: number) => count > 0
        ? `💳 Ожидающие платежи (${count})`
        : `💳 Нет ожидающих платежей`,

      pendingPaymentItem: (
        index: number,
        username: string | null,
        telegramId: bigint,
        plan: string,
        amount: number,
        createdAt: string
      ) => `${index}. @${username ?? "unknown"} (${telegramId})
   ${plan} — ${amount}₽
   Создан: ${createdAt}`,

      paymentHistory: (count: number) => `📜 История платежей (последние ${count})`,

      paymentHistoryItem: (
        index: number,
        username: string | null,
        telegramId: bigint,
        plan: string,
        amount: number,
        status: string,
        createdAt: string
      ) => `${index}. @${username ?? "unknown"} — ${amount}₽
   ${plan} | ${status} | ${createdAt}`,

      userSearch: `🔍 Поиск пользователя

Введи @username или Telegram ID:`,

      userNotFound: `❌ Пользователь не найден`,

      userCard: (data: {
        username: string | null;
        telegramId: bigint;
        platform: string | null;
        createdAt: string;
        status: string;
        expiresAt: string | null;
        usedTrafficMB: number;
        paymentsCount: number;
        paymentsTotal: number;
        referralsCount: number;
        referralDays: number;
      }) => `👤 ${data.username ? `@${data.username}` : "Без username"} (${data.telegramId})

📅 Зарегистрирован: ${data.createdAt}
📱 Платформа: ${data.platform ?? "не указана"}

📦 Подписка
├ Статус: ${data.status}
${data.expiresAt ? `├ До: ${data.expiresAt}` : ""}
└ Трафик: ${data.usedTrafficMB} МБ

💰 Платежи: ${data.paymentsCount} (${data.paymentsTotal} ₽)

🔗 Рефералы: ${data.referralsCount} (+${data.referralDays} дней)`,

      addDaysPrompt: `➕ Добавить дни

Сколько дней добавить?`,

      addDaysSuccess: (days: number, newExpiresAt: string) =>
        `✅ Добавлено ${days} дней. Подписка до ${newExpiresAt}`,

      userBlocked: (username: string | null, telegramId: bigint) =>
        `⛔ Пользователь ${username ?? telegramId} заблокирован`,

      userUnblocked: (username: string | null, telegramId: bigint) =>
        `✅ Пользователь ${username ?? telegramId} разблокирован`,

      broadcast: `📢 Рассылка

Выбери аудиторию:`,

      broadcastSegments: {
        trial: "🆓 Триальщики",
        expired: "💤 Истекшие",
        expiringSoon: "⏰ Скоро истекает (7 дней)",
        active: "💎 Активные",
        all: "📝 Все",
      },

      broadcastConfirm: (segment: string, count: number) =>
        `📢 Отправить рассылку?

Аудитория: ${segment}
Получателей: ${count}

Введи текст сообщения:`,

      broadcastStarted: (count: number) => `📤 Рассылка начата (${count} получателей)`,
      broadcastProgress: (sent: number, total: number, errors: number) =>
        `📤 Отправлено: ${sent}/${total}${errors > 0 ? ` (ошибок: ${errors})` : ""}`,
      broadcastComplete: (sent: number, errors: number) =>
        `✅ Рассылка завершена

Отправлено: ${sent}
Ошибок: ${errors}`,

      systemStatus: (data: {
        rwStatus: string;
        rwError?: string;
        queueJobs: number;
        usersTotal: number;
        usersActive: number;
      }) => `⚙️ Статус системы

🔌 Remnawave: ${data.rwStatus}${data.rwError ? ` (${data.rwError})` : ""}

📊 БД
├ Всего юзеров: ${data.usersTotal}
└ Активных подписок: ${data.usersActive}

📬 Очередь: ${data.queueJobs} задач`,

      buttons: {
        metrics: "📊 Метрики",
        metricsToday: "Сегодня",
        metrics7d: "7 дней",
        metrics30d: "30 дней",
        payments: "💳 Платежи",
        pendingPayments: "⏳ Ожидающие",
        paymentHistory: "📜 История",
        users: "👥 Пользователи",
        searchUser: "🔍 Поиск",
        broadcast: "📢 Рассылка",
        system: "⚙️ Система",
        back: "↩️ Назад",
        backToAdmin: "↩️ В админку",
        addDays: "➕ Добавить дни",
        blockUser: "⛔ Заблокировать",
        unblockUser: "✅ Разблокировать",
        writeUser: "📨 Написать",
        confirmPayment: "✅ Подтвердить",
        rejectPayment: "❌ Отклонить",
        add7days: "+7 дней",
        add30days: "+30 дней",
        add90days: "+90 дней",
        cancel: "❌ Отмена",
        confirmBroadcast: "✅ Отправить",
      },

      toasts: {
        daysAdded: "Дни добавлены!",
        userBlocked: "Пользователь заблокирован",
        userUnblocked: "Пользователь разблокирован",
        broadcastStarted: "Рассылка запущена",
        error: "Ошибка, попробуй снова",
      },
    },
  },
} as const;
