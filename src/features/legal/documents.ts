import { BRAND } from "@/config/brand";
type Section = { title: string; body: string };
/** Product policies describe actual behavior; operator contact details must be finalized for store submission. */
export const legalDocuments: Record<
  "ar" | "en",
  Record<"terms" | "privacy", Section[]>
> = {
  ar: {
    terms: [
      {
        title: "عن Craftly",
        body: `يشغّل Craftly ${BRAND.operator} لربط العملاء بمقدّمي خدمات البيت والسيارة في فلسطين. عند إنشاء حساب أو طلب خدمة، توافق على هذه الشروط. لا تُلغي هذه الشروط أي حقوق إلزامية يقررها القانون.`,
      },
      {
        title: "حسابك ومعلومات الطلب",
        body: "يجب تقديم بيانات صحيحة، والمحافظة على أمان الحساب، واستخدام الخدمة فقط للأعمال المشروعة. قد نوقف الحسابات التي تستعمل الاحتيال أو الإساءة أو تعرض الآخرين للخطر. يتحمل صاحب الطلب مسؤولية صلاحية الدخول إلى الموقع أو تسليم المركبة.",
      },
      {
        title: "الحجز والسعر",
        body: "الطلب الأولي بانتظار تأكيد مقدم الخدمة. تُعرض الأسعار بالشيكل، ويثبت السعر الأساسي عند الحجز. مدة الموعد المعتاد ساعة؛ في خدمة السيارات يُخصّص الموعد للاستلام، ولا يحدد مدة الإصلاح. لا يشمل الحجز أعمالًا إضافية أو قطع غيار إلا إذا عُرضت وتمت الموافقة عليها. لا يجري التطبيق خصمًا إلكترونيًا حاليًا؛ يجب توضيح طريقة السداد مع مقدم الخدمة.",
      },
      {
        title: "استلام السيارة وإصلاحها وإرجاعها",
        body: "قدّم وصف العطل وبيانات السيارة وعنوان الاستلام والإرجاع. سلّم المركبة فقط إلى مقدم الخدمة المؤكد، وسجّل حالتها عند التسليم. يقدم المزود نتيجة الفحص وعرض تكلفة ومدة متوقعة؛ لا يبدأ الإصلاح المدفوع قبل موافقتك. أي زيادة تحتاج عرضًا جديدًا وموافقة جديدة. يمكنك رفض العرض من تفاصيل الحجز؛ عندها تُعاد السيارة دون إصلاح، مع تسوية أجور الاستلام والفحص المتفق عليها مسبقًا. هذه الخدمة ليست بديلًا عن خدمات الطوارئ ولا تعني وجود مزود متاح فورًا.",
      },
      {
        title: "الإلغاء والمشكلات",
        body: "يمكن إلغاء الحجز من التطبيق قبل انتقال مقدم الخدمة إلى الموقع. بعد بدء الانتقال أو التنفيذ، استخدم الدعم لتنسيق الإلغاء أو حل الخلاف. لا تفرض Craftly رسوم إلغاء تلقائية. يجب الإفصاح عن أي رسوم أو شروط خاصة والموافقة عليها قبل التنفيذ. يمكن فتح طلب دعم من الحساب لمراجعة مشكلة في الخدمة أو التسليم أو التسعير.",
      },
      {
        title: "الجودة والتقييمات",
        body: "قدم وصفًا دقيقًا ومكانًا آمنًا للعمل. لا تعني الموافقة على حساب مزود ضمانًا لكل نتيجة. يجب أن تعكس التقييمات تجربة فعلية، ولا تتضمن بيانات شخصية أو محتوى مسيئًا. يُتاح التقييم بعد اكتمال الخدمة. شروط الضمان الخاصة بالعمل أو القطع يجب بيانها في عرض المزود، مع بقاء حقوقك القانونية.",
      },
      {
        title: "التواصل وتحديث الشروط",
        body: "للمساعدة أو الاعتراض، استخدم الدعم داخل التطبيق. يمكنك حذف حسابك من الملف الشخصي بعد تسوية الخدمات الجاري تنفيذها. تُعرض النسخة السارية وتاريخها هنا، وتحتاج التغييرات الجوهرية موافقة عند الاستخدام التالي. لا تمنح هذه الشروط حق استعمال صور أو بيانات الآخرين دون إذن.",
      },
    ],
    privacy: [
      {
        title: "الموقع والخرائط والمساعد",
        body: "اختيار الموقع اختياري ويطلب الإذن عند ضغطك فقط. نحفظ الإحداثيات والدقة مع الحجز أو العنوان الذي تختار حفظه، ونزيلها عند حذف الحساب. الخريطة تستخدم خدمات Apple أو Google على الهاتف وOpenStreetMap على الويب؛ قد تتلقى هذه الخدمات عنوان الشبكة والمنطقة المعروضة. المساعد الإرشادي يعمل دون إرسال النص إلى Google. إذا فُعّل Gemini بعد اعتماد أهليته، يتطلب تأكيد أنك بالغ وموافقتك المنفصلة قبل إرسال النص إلى Google. لا نرسل بيانات حجوزاتك تلقائيًا؛ نتجنب الهاتف والبريد في النص، لكن عليك ألا تكتب أسرارًا أو عناوين أو بيانات مركبة. الرد آلي ولا ينفذ إجراءً نيابةً عنك، ولا نخزن محادثاته في قاعدة Craftly.",
      },
      {
        title: "إشعارات الجهاز والعناوين المحفوظة",
        body: "يمكنك حفظ عناوينك ومفضلاتك وحذفها من الحساب. عند اختيار إشعارات الجهاز نسجل رمز الإرسال ونستخدم Expo وخدمات Apple أو Google لإرسال تنبيه عام دون عنوان أو هاتف أو تفاصيل سيارة. يمكنك إيقافها من التطبيق أو إعدادات الجهاز. قد تتأخر الإشعارات أو لا تصل؛ صندوق الإشعارات والحجز داخل الحساب هما مرجع الحالة.",
      },
      {
        title: "المسؤول عن البيانات",
        body: `المشغّل هو ${BRAND.operator}، باسم Craftly. نستخدم البيانات لتشغيل الحسابات والحجوزات والدعم وإدارة مقدمي الخدمات. يمكنك التواصل بشأن الخصوصية وطلبات الوصول أو التصحيح أو إزالة الحساب من الدعم داخل التطبيق.`,
      },
      {
        title: "ما نجمعه",
        body: "بيانات الحساب التي يقدمها المستخدم أو مزود تسجيل الدخول، وبيانات الاتصال والعنوان والموعد والخدمة والتقييمات وطلبات الدعم. لطلبات السيارات نحتاج بيانات المركبة والعطل والاستلام والإرجاع وعرض الإصلاح والموافقة عليه. لا نطلب الوصول إلى جهات الاتصال أو الموقع المستمر، ولا نخزّن بيانات بطاقات الدفع.",
      },
      {
        title: "لمن تظهر البيانات",
        body: "يظهر لمقدم الخدمة المعني ما يحتاجه لتنفيذ الحجز، وللإدارة ما تحتاجه للمراجعة والدعم. أسماء المزودين وملفاتهم وخدماتهم وأسعارهم وبيانات الاتصال المنشورة قد تكون مرئية للعملاء. تستخدم خدمات متخصصة لإدارة تسجيل الدخول واستضافة قاعدة البيانات؛ بيانات تسجيل الدخول تخضع أيضًا لسياسات مزود الهوية الذي تختاره.",
      },
      {
        title: "الأمان والإشعارات",
        body: "نقيّد البيانات الخاصة بالحساب والأدوار المناسبة، ونحتفظ بسجل تغييرات الحجز. تظهر إشعارات الطلب داخل الحساب. عند تفعيل قياس الأخطاء نرسل معلومات تقنية محدودة بعد إزالة بيانات المستخدم والطلبات من تقارير التطبيق. لا يوجد تعقب إعلاني في التطبيق.",
      },
      {
        title: "مدة الاحتفاظ وحقوقك",
        body: "نحتفظ بما يلزم لتنفيذ الخدمات وتسوية المشكلات وحماية السجلات والالتزامات القانونية، ثم نزيل البيانات الشخصية أو نخفي هويتها عندما تزول الحاجة. يمكنك طلب نسخة أو تصحيح من الدعم، أو حذف حسابك من الملف الشخصي. يؤدي الحذف إلى إلغاء الحجوزات غير المنفذة وإزالة بياناتك الشخصية والتقييمات وطلبات الدعم؛ تبقى سجلات حجوزات منزوعة الهوية وبصمة غير قابلة للعكس لمنع الجلسات القديمة من إعادة إنشاء البيانات. قد نحتاج للتحقق من هويتك أو تسوية خدمة نشطة قبل إتمام الحذف، وسنوضح أي سجلات يجب الاحتفاظ بها وسببها.",
      },
    ],
  },
  en: {
    terms: [
      {
        title: "About Craftly",
        body: `Craftly is operated by ${BRAND.operator} to connect customers with home and vehicle service providers in Palestine. By creating an account or requesting a service, you agree to these terms. Mandatory rights under applicable law remain unaffected.`,
      },
      {
        title: "Your account and request",
        body: "Provide accurate information, protect your account, and use services for lawful purposes. Fraud, abuse or unsafe conduct may lead to suspension. The customer must be authorized to provide access to the property or hand over the vehicle.",
      },
      {
        title: "Bookings and prices",
        body: "A new booking awaits provider confirmation. Prices are in ILS and the base price is recorded at booking. Standard appointment slots last one hour; a vehicle slot covers collection, not the full repair duration. Additional work and parts need an explicit quotation and approval. The app currently does not collect electronic payments; agree the payment method with your provider.",
      },
      {
        title: "Vehicle collection, repair and return",
        body: "Describe the fault, vehicle and collection/return addresses. Hand the vehicle only to the confirmed provider and record its condition at handover. The provider supplies diagnosis, a repair quotation and expected duration. Paid repairs require your approval. Any cost increase requires a new quotation and approval. You can decline in booking details; the vehicle then returns without repair, with previously agreed collection/diagnosis costs settled separately. This is not an emergency service or a promise of immediate provider availability.",
      },
      {
        title: "Cancellation and disputes",
        body: "You can cancel in-app before the provider starts travelling. Once travel or work begins, contact support to coordinate cancellation or a dispute. Craftly does not apply automatic cancellation charges. Any provider-specific charges or conditions must be disclosed and accepted before work starts. Submit a support request for service, handover or pricing concerns.",
      },
      {
        title: "Quality and reviews",
        body: "Provide a safe work environment and accurate instructions. Approval of a provider account does not guarantee every outcome. Reviews must describe actual experiences without personal information or abusive content, and are available after completion. Providers must state applicable work/parts warranties in their quotation; your legal rights remain unaffected.",
      },
      {
        title: "Contact and changes",
        body: "Use in-app support for assistance or disputes. Delete your account from your profile after resolving services already underway. The current version and date are shown here. Material changes require acceptance on your next use. These terms do not authorize use of another person's photos or data without permission.",
      },
    ],
    privacy: [
      {
        title: "Location, maps and assistant",
        body: "Location is optional and permission is requested only when you tap. Coordinates and accuracy are stored with a booking or an address you explicitly save and removed on account deletion. Maps use Apple or Google on phones and OpenStreetMap on the web; these services may receive your IP address and viewed area. The guide assistant does not send text to Google. If Gemini is enabled after eligibility approval, separate adult confirmation and consent are required before text is sent to Google. Booking details are not sent automatically. We redact phone/email patterns, but do not enter secrets, addresses or vehicle details. Replies are automated, cannot act on your behalf, and conversations are not stored in Craftly's database.",
      },
      {
        title: "Device notifications and saved addresses",
        body: "You may save and remove addresses and favorites. Opting into device notifications registers a delivery token and uses Expo and Apple or Google services to send a generic update without addresses, phones or vehicle details. Disable notifications in the app or device settings. Delivery may be delayed or fail; the in-account inbox and booking are the source of status.",
      },
      {
        title: "Data responsibility",
        body: `${BRAND.operator} operates Craftly. We use data to provide accounts, bookings, support and provider management. Contact in-app support for privacy, access, correction or account removal requests.`,
      },
      {
        title: "Information collected",
        body: "Account details supplied by you or your sign-in provider, contact/address information, appointment and service details, reviews and support requests. Vehicle requests include vehicle/fault details, collection/return addresses, repair quotations and approvals. We do not request contacts or continuous location access and do not store payment card data.",
      },
      {
        title: "Who receives information",
        body: "The assigned provider receives information needed to fulfil the booking, and administrators receive information needed for support and review. Published provider profiles, prices and contact details are visible to customers. Specialized services handle authentication and database hosting; your chosen identity provider also has its own privacy policy.",
      },
      {
        title: "Security and notifications",
        body: "Private information is restricted by account and role, and booking changes are recorded. Notifications appear in your account. If error monitoring is configured, limited technical reports are sent with user and request information removed. The app has no advertising tracking.",
      },
      {
        title: "Retention and your rights",
        body: "We retain information needed to fulfil services, resolve disputes, protect records and meet legal obligations, then remove personal information or de-identify it when no longer needed. Request access or correction through support, or delete your account from your profile. Deletion cancels unfulfilled bookings and removes personal details, reviews and support requests. De-identified booking records and a one-way account fingerprint remain to prevent stale sessions from recreating data. Identity verification or resolution of an active service may be necessary; any legally retained records and reasons will be explained.",
      },
    ],
  },
};
