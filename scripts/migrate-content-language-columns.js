const { neon } = require("@neondatabase/serverless");

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

const sql = neon(databaseUrl);

const categories = [
  {
    slug: "cleaning",
    nameAr: "التنظيف",
    descriptionAr: "خدمات تنظيف منزلية احترافية",
  },
  {
    slug: "plumbing",
    nameAr: "السباكة",
    descriptionAr: "خدمات إصلاح وتركيب أعمال السباكة",
  },
  {
    slug: "electrical",
    nameAr: "الكهرباء",
    descriptionAr: "خدمات إصلاح وتركيب الأعمال الكهربائية",
  },
  {
    slug: "carpentry",
    nameAr: "النجارة",
    descriptionAr: "خدمات النجارة وإصلاح الأثاث",
  },
  {
    slug: "ac-repair",
    nameAr: "صيانة المكيفات",
    descriptionAr: "خدمات صيانة وإصلاح أجهزة التكييف",
  },
  {
    slug: "painting",
    nameAr: "الدهان",
    descriptionAr: "خدمات دهان وديكور المنازل",
  },
  {
    slug: "home-salon",
    nameAr: "صالون منزلي",
    descriptionAr: "خدمات العناية الشخصية في المنزل",
  },
];

const services = [
  {
    slug: "standard-home-cleaning",
    nameAr: "تنظيف منزلي عادي",
    descriptionAr: "تنظيف عام لغرف النوم وغرف المعيشة والمطابخ والحمامات.",
  },
  {
    slug: "deep-cleaning",
    nameAr: "تنظيف عميق",
    descriptionAr: "تنظيف عميق ومفصل لجميع أجزاء المنزل.",
  },
  {
    slug: "sofa-cleaning",
    nameAr: "تنظيف الكنب",
    descriptionAr: "تنظيف احترافي للكنب والمفروشات.",
  },

  {
    slug: "water-leak-repair",
    nameAr: "إصلاح تسرب المياه",
    descriptionAr: "كشف وإصلاح تسربات المياه في المنزل.",
  },
  {
    slug: "faucet-repair",
    nameAr: "إصلاح الحنفيات",
    descriptionAr: "إصلاح أو استبدال الحنفيات التالفة.",
  },
  {
    slug: "drain-cleaning",
    nameAr: "تسليك المصارف",
    descriptionAr: "تسليك الأحواض والمصارف المسدودة.",
  },

  {
    slug: "light-installation",
    nameAr: "تركيب الإنارة",
    descriptionAr: "تركيب إنارة السقف والمصابيح ووحدات الإضاءة.",
  },
  {
    slug: "socket-repair",
    nameAr: "إصلاح المقابس الكهربائية",
    descriptionAr: "إصلاح أو استبدال المقابس الكهربائية.",
  },
  {
    slug: "electrical-inspection",
    nameAr: "فحص التمديدات الكهربائية",
    descriptionAr: "فحص أنظمة الكهرباء المنزلية وتحديد الأعطال.",
  },

  {
    slug: "door-repair",
    nameAr: "إصلاح الأبواب",
    descriptionAr: "إصلاح الأبواب الخشبية والمفصلات والإطارات.",
  },
  {
    slug: "furniture-repair",
    nameAr: "إصلاح الأثاث",
    descriptionAr: "إصلاح الأثاث المنزلي التالف.",
  },
  {
    slug: "furniture-assembly",
    nameAr: "تركيب الأثاث",
    descriptionAr: "خدمة احترافية لتركيب وتجميع الأثاث.",
  },

  {
    slug: "ac-maintenance",
    nameAr: "صيانة المكيفات",
    descriptionAr: "صيانة عامة لأجهزة التكييف.",
  },
  {
    slug: "ac-cleaning",
    nameAr: "تنظيف المكيفات",
    descriptionAr: "تنظيف وحدات التكييف والفلاتر.",
  },
  {
    slug: "air-conditioner-repair",
    nameAr: "إصلاح المكيفات",
    descriptionAr: "تشخيص وإصلاح أعطال أجهزة التكييف.",
  },

  {
    slug: "interior-painting",
    nameAr: "دهان داخلي",
    descriptionAr: "دهان احترافي للغرف والجدران الداخلية.",
  },
  {
    slug: "exterior-painting",
    nameAr: "دهان خارجي",
    descriptionAr: "خدمات دهان واجهات وجدران المنزل الخارجية.",
  },
  {
    slug: "wall-touch-up",
    nameAr: "ترميم دهان الجدران",
    descriptionAr: "إصلاحات بسيطة للدهان ومعالجة آثار الجدران.",
  },

  {
    slug: "home-haircut",
    nameAr: "قص الشعر",
    descriptionAr: "خدمة قص شعر احترافية في المنزل.",
  },
  {
    slug: "hair-styling",
    nameAr: "تصفيف الشعر",
    descriptionAr: "خدمة تصفيف شعر احترافية في المنزل.",
  },
  {
    slug: "home-beauty-service",
    nameAr: "خدمات التجميل والعناية",
    descriptionAr: "خدمات التجميل والعناية الشخصية في المنزل.",
  },
];

async function run() {
  console.log("Starting content migration...");

  // ========================================
  // ENGLISH
  // ========================================

  await sql`
    UPDATE categories
    SET
      name_en = COALESCE(name_en, name),
      description_en = COALESCE(description_en, description)
  `;

  await sql`
    UPDATE services
    SET
      name_en = COALESCE(name_en, name),
      description_en = COALESCE(description_en, description)
  `;

  // ========================================
  // ARABIC CATEGORIES
  // ========================================

  for (const category of categories) {
    const result = await sql`
      UPDATE categories
      SET
        name_ar = ${category.nameAr},
        description_ar = ${category.descriptionAr},
        updated_at = NOW()
      WHERE slug = ${category.slug}
      RETURNING slug
    `;

    if (result.length === 0) {
      console.warn(`Category not found: ${category.slug}`);
    }
  }

  // ========================================
  // ARABIC SERVICES
  // ========================================

  for (const service of services) {
    const result = await sql`
      UPDATE services
      SET
        name_ar = ${service.nameAr},
        description_ar = ${service.descriptionAr},
        updated_at = NOW()
      WHERE slug = ${service.slug}
      RETURNING slug
    `;

    if (result.length === 0) {
      console.warn(`Service not found: ${service.slug}`);
    }
  }

  // ========================================
  // VALIDATION
  // ========================================

  const categoryCheck = await sql`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (
        WHERE name_en IS NULL
      )::int AS missing_name_en,
      COUNT(*) FILTER (
        WHERE name_ar IS NULL
      )::int AS missing_name_ar
    FROM categories
  `;

  const serviceCheck = await sql`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (
        WHERE name_en IS NULL
      )::int AS missing_name_en,
      COUNT(*) FILTER (
        WHERE name_ar IS NULL
      )::int AS missing_name_ar
    FROM services
  `;

  console.log("");
  console.log("Categories:");
  console.table(categoryCheck);

  console.log("Services:");
  console.table(serviceCheck);

  console.log("");
  console.log("Content migration complete.");
}

run().catch((error) => {
  console.error("CONTENT MIGRATION FAILED:", error);

  process.exit(1);
});
