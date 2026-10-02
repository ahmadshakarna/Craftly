/** Reviewed answers remain available when the external AI service is disabled or unavailable. */
export const helpTopics = [
  {
    id: "booking",
    ar: {
      title: "كيف أحجز؟",
      answer:
        "اختار التصنيف والخدمة، بعدها مقدم الخدمة والموعد. اكتب عنوانًا واضحًا ورقم التواصل، وراجع الطلب قبل إرساله. الطلب بانتظار تأكيد مقدم الخدمة.",
      route: "/(tabs)/categories",
    },
    en: {
      title: "How do I book?",
      answer:
        "Choose a service and provider, select a date, provide an address and phone, then review and send. The request awaits provider confirmation.",
      route: "/(tabs)/categories",
    },
  },
  {
    id: "tracking",
    ar: {
      title: "كيف أتابع طلبي؟",
      answer:
        "افتح حجوزاتي ثم تفاصيل الطلب. هناك تظهر الحالة الحالية وتحديثات السيارة إذا طلبت استلامًا وإصلاحًا.",
      route: "/(tabs)/bookings",
    },
    en: {
      title: "Track my booking",
      answer:
        "Open My bookings and select the request. Its current status and vehicle progress appear in the details.",
      route: "/(tabs)/bookings",
    },
  },
  {
    id: "vehicle",
    ar: {
      title: "كيف بتشتغل خدمة السيارة؟",
      answer:
        "احجز موعد الاستلام ووضح العطل وبيانات السيارة وعنوان الإرجاع. مقدم الخدمة يفحصها ويرسل عرض إصلاح. وافق أو ارفض من تفاصيل الحجز؛ الإصلاح لا يبدأ قبل الموافقة.",
      route: "/(tabs)/categories",
    },
    en: {
      title: "How does vehicle care work?",
      answer:
        "Book collection and provide vehicle/fault and return details. The provider diagnoses it and sends a quote. Approve or decline in booking details. Repairs require approval.",
      route: "/(tabs)/categories",
    },
  },
  {
    id: "cancel",
    ar: {
      title: "كيف ألغي طلب؟",
      answer:
        "تقدر تلغي من تفاصيل الحجز قبل ما مقدم الخدمة يبدأ الطريق. إذا بدأ الطريق أو الشغل، تواصل مع الدعم لترتيب الحل.",
      route: "/support",
    },
    en: {
      title: "Cancel a booking",
      answer:
        "Cancel from booking details before the provider starts travelling. Once travel or work has started, contact support.",
      route: "/support",
    },
  },
  {
    id: "provider",
    ar: {
      title: "أنا مزوّد، شو الخطوة التالية؟",
      answer:
        "من شغلي اليوم افتح الطلب. الزر الأساسي بيوضح الخطوة التالية: قبول، بالطريق، بدء العمل أو إكمال. خدمة السيارة إلها مراحل فحص وعرض وإرجاع منفصلة.",
      route: "/provider-dashboard",
    },
    en: {
      title: "Provider: what comes next?",
      answer:
        "Open My work today. The primary button shows the next step: accept, travel, start or finish. Vehicle care has separate diagnosis, quotation and return steps.",
      route: "/provider-dashboard",
    },
  },
  {
    id: "support",
    ar: {
      title: "بدي أتواصل مع الدعم",
      answer:
        "افتح الدعم واكتب وصف المشكلة. لا ترسل كلمات مرور أو بيانات بطاقات. سيتم التعامل معها من الإدارة.",
      route: "/support",
    },
    en: {
      title: "Contact support",
      answer:
        "Open support and describe the issue. Do not send passwords or payment card details. Administrators review support requests.",
      route: "/support",
    },
  },
] as const;
/** Deterministic help is explicitly labelled as a guide, never presented as a model answer. */
export function localHelpTopic(question: string) {
  const value = question.toLowerCase().replace(/[أإآ]/g, "ا");
  const rules: [string, RegExp][] = [
    ["cancel", /الغ|cancel/],
    ["vehicle", /سيار|مركب|car\b|vehicle/],
    ["tracking", /تابع|تتبع|حالة|track|status/],
    ["provider", /مزود|مقدم|provider/],
    ["support", /دعم|شكوى|support|complaint/],
    ["booking", /حجز|احجز|موعد|book|appointment/],
  ];
  const id = rules.find(([, pattern]) => pattern.test(value))?.[0];
  return helpTopics.find((topic) => topic.id === id);
}
/** Short digit/secret-looking patterns are removed before any optional model request. */
export function redactAssistantText(text: string) {
  return text
    .replace(/(?:\+?\d[\d\s-]{6,}\d)/g, "[private number]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/(?:sk_|AIza|Bearer\s)[\w.-]+/g, "[secret]");
}
