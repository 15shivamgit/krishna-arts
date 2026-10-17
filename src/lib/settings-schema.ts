import { z } from "zod";

// Single source of truth for the key-value Setting table (DECISIONS.md, Kratavo ADR-011): every
// key, its Zod schema and default. The seed writes defaults; Admin > Settings (Phase 4) edits them
// and every save revalidates the `settings` cache tag, so the site updates at once.
// Money is paise. Keys in OWNER_KEYS are placeholders the owners must fill (dashboard warns).
// Text starting with SAMPLE_PREFIX is dummy content to be replaced (dashboard warns).

export const SAMPLE_PREFIX = "[Sample]";

const paise = z.number().int().min(0).max(100_000_000);
const shortText = (max: number) => z.string().trim().max(max);
const nullableText = (max: number) => z.string().trim().max(max).nullable();

/** English + Hindi pair; an empty Hindi value falls back to English on the site. */
const bilingual = (max: number) => z.object({ en: shortText(max), hi: shortText(max) });
/** Bilingual, also accepting a plain string saved before the setting had a Hindi version. */
const legacyBilingual = (max: number) =>
  z.preprocess(
    (value) => (typeof value === "string" ? { en: value, hi: "" } : value),
    bilingual(max),
  );

// Images and links render on every page: only https URLs or site paths ("/brand/...") are accepted.
const urlOrPath = z
  .string()
  .trim()
  .max(500)
  .refine((value) => /^https:\/\/\S+$/i.test(value) || /^\/[\w\-./]+$/.test(value), {
    message: "Use a full https:// link or a site path starting with /",
  });
const nullableUrl = urlOrPath.nullable();
const httpsUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => /^https:\/\/\S+$/i.test(value), { message: "Use a full https:// link" })
  .nullable();

const phone = z
  .string()
  .trim()
  .regex(/^\+?[\d\s-]{10,16}$/, "Enter a phone number with country code, e.g. +91 98765 43210")
  .nullable();

const POLICY_MAX = 8000;

export const SETTING_DEFINITIONS = {
  // ---------- Brand ----------
  "site.name": { schema: shortText(80).min(1), default: "Krishna Arts" },
  "site.tagline": {
    schema: bilingual(120),
    default: {
      en: "Handmade gold foil paintings from Bihar",
      hi: "बिहार की हस्तनिर्मित गोल्ड फॉइल पेंटिंग",
    },
  },
  "site.logoUrl": { schema: nullableUrl, default: "/brand/logo-emblem.webp" },
  "site.logoFullUrl": { schema: nullableUrl, default: "/brand/logo-full.webp" },
  "site.faviconUrl": { schema: nullableUrl, default: null },

  // ---------- Contact ----------
  "site.whatsappNumber": { schema: phone, default: null }, // [OWNER]
  "site.phone": { schema: phone, default: null }, // [OWNER]
  "site.email": { schema: z.email().max(191).nullable(), default: null }, // [OWNER]
  "site.city": { schema: nullableText(120), default: "Bihar, India" },
  "site.supportHours": { schema: nullableText(120), default: null }, // [OWNER]
  "social.instagram": {
    schema: httpsUrl,
    default: "https://www.instagram.com/krishna_arts_tanjore_painting",
  },
  "social.facebook": { schema: httpsUrl, default: null },
  "social.youtube": { schema: httpsUrl, default: null },
  "social.x": { schema: httpsUrl, default: null },
  "social.pinterest": { schema: httpsUrl, default: null },
  "social.linkedin": { schema: httpsUrl, default: null },
  "social.threads": { schema: httpsUrl, default: null },

  // ---------- Shipping (flat rate per zone, DECISIONS.md) ----------
  "shipping.bihar": { schema: paise, default: 15_000 }, // [OWNER] placeholder ₹150
  "shipping.restOfIndia": { schema: paise, default: 30_000 }, // [OWNER] placeholder ₹300
  "shipping.international": { schema: paise, default: 250_000 }, // [OWNER] placeholder ₹2,500
  "shipping.internationalEnabled": { schema: z.boolean(), default: true },
  // ISO country codes we ship to outside India; empty list = every country.
  "shipping.countries": {
    schema: z.array(z.string().regex(/^[A-Z]{2}$/, "Use 2-letter country codes")).max(250),
    default: [],
  },
  "shipping.customsNote": {
    schema: bilingual(300),
    default: {
      en: "International orders: customs duty and taxes, if any, are paid by the buyer.",
      hi: "विदेश के ऑर्डर: कस्टम ड्यूटी और टैक्स, यदि लगें, खरीदार देता है।",
    },
  },
  "shipping.deliveryText": {
    schema: bilingual(160),
    default: {
      en: "Delivered in 5–8 days in India after dispatch.",
      hi: "भेजने के बाद भारत में 5–8 दिन में डिलीवरी।",
    },
  },
  "painting.defaultDispatchDays": { schema: z.number().int().min(0).max(120), default: 3 },

  // ---------- Custom orders ----------
  "custom.defaultAdvancePercent": { schema: z.number().int().min(0).max(100), default: 50 },
  "custom.typicalDays": { schema: z.number().int().min(1).max(365), default: 21 },
  "custom.intro": {
    schema: bilingual(600),
    default: {
      en: "Tell us the painting you have in mind. We reply with a price and time, you pay an advance, and we start painting.",
      hi: "बताइए आप कैसी पेंटिंग चाहते हैं। हम कीमत और समय बताएँगे, आप एडवांस देंगे, और हम पेंटिंग शुरू करेंगे।",
    },
  },

  // ---------- Blog ----------
  "blog.showInMenu": { schema: z.boolean(), default: true },
  "blog.intro": {
    schema: bilingual(400),
    default: {
      en: "Stories from our studio: melas and exhibitions, the people who visit us, videos of the work, and what the newspapers wrote.",
      hi: "हमारे स्टूडियो की कहानियाँ: मेले और प्रदर्शनियाँ, हमसे मिलने आए लोग, काम के वीडियो, और अख़बारों ने क्या लिखा।",
    },
  },

  // ---------- Home and About ----------
  "home.trustChips": {
    schema: z.array(bilingual(40)).max(4),
    default: [
      { en: "Handmade original", hi: "हाथ से बनी मूल कृति" },
      { en: "Certificate of authenticity", hi: "प्रामाणिकता प्रमाणपत्र" },
      { en: "Safe packaging", hi: "सुरक्षित पैकिंग" },
      { en: "Secure online payment", hi: "सुरक्षित ऑनलाइन भुगतान" },
    ],
  },
  "home.artistsImageUrl": { schema: nullableUrl, default: null }, // [OWNER]
  "home.artistsStory": {
    schema: bilingual(1200),
    default: {
      en: `${SAMPLE_PREFIX} We are an artist couple from Bihar. Every painting is drawn, filled and finished in gold foil by hand in our home studio.`,
      hi: `${SAMPLE_PREFIX} हम बिहार के एक कलाकार दंपति हैं। हर पेंटिंग हमारे घर के स्टूडियो में हाथ से बनाई और गोल्ड फॉइल से सजाई जाती है।`,
    },
  },
  "about.story": {
    schema: bilingual(5000),
    default: {
      en: `${SAMPLE_PREFIX} Our journey began with small paintings for family and friends. Today our work is shown at melas across Bihar, has been featured on news channels, and was appreciated by the Chief Minister of Bihar.\n\nThis text is a placeholder. Replace it in Admin > Settings > Home and About.`,
      hi: `${SAMPLE_PREFIX} हमारी यात्रा परिवार और दोस्तों के लिए छोटी पेंटिंग से शुरू हुई। आज हमारा काम बिहार के मेलों में दिखाया जाता है, समाचार चैनलों पर आया है और बिहार के मुख्यमंत्री ने इसकी सराहना की है।\n\nयह नमूना पाठ है। इसे एडमिन > सेटिंग्स में बदलें।`,
    },
  },
  "about.photos": { schema: z.array(urlOrPath).max(8), default: [] },

  // ---------- Certificate of authenticity ----------
  "certificate.artistNames": {
    schema: shortText(120).min(1),
    default: `${SAMPLE_PREFIX} Artist names`,
  }, // [OWNER]
  "certificate.signatureUrl": { schema: nullableUrl, default: null }, // [OWNER]
  "certificate.footerText": {
    schema: shortText(300),
    default: "This painting is an original work, made by hand by the artists named above.",
  },

  // ---------- Policies (01-requirements.md defaults; owners review) ----------
  "policy.shipping": {
    schema: bilingual(POLICY_MAX),
    default: {
      en: "Every painting is packed with protective layers and sent by courier. The shipping charge depends on the delivery address (Bihar, rest of India, international) and is shown at checkout. Ready paintings are dispatched within the days shown on each painting; you receive the courier name and tracking number by email.",
      hi: "",
    },
  },
  "policy.returns": {
    schema: bilingual(POLICY_MAX),
    default: {
      en: "Custom paintings cannot be returned. Ready-made paintings can be returned within 7 days of delivery if unused and in the original packaging; the buyer pays return shipping.\n\nDamage in transit: tell us within 48 hours of delivery with unboxing photos or video, and we replace the painting or refund in full.\n\nCancellation is free before the order is packed; after that it is not possible.\n\nRefunds go to the original payment method within 7 working days.",
      hi: "",
    },
  },
  "policy.privacy": {
    schema: bilingual(POLICY_MAX),
    default: {
      en: "We collect only what we need to deliver your order and answer your messages: name, email, phone and address. Payments are handled by Razorpay; we never see or store card details. We do not sell or share your data, except with the courier that delivers your order.",
      hi: "",
    },
  },
  "policy.terms": {
    schema: bilingual(POLICY_MAX),
    default: {
      en: "Prices are in Indian rupees and final; GST is not charged. Each painting is handmade, so small differences from the photos are part of its character. An order is confirmed only after the online payment succeeds.",
      hi: "",
    },
  },

  // ---------- Notifications ----------
  // Who receives new-order, custom-request and message alerts. The seed adds the admin email.
  "notify.adminEmails": { schema: z.array(z.email().max(191)).max(5), default: [] },

  // ---------- SEO ----------
  // English + Hindi (Phase 10). A value saved earlier as plain English text is kept as the English.
  "seo.defaultTitle": {
    schema: legacyBilingual(70),
    default: {
      en: "Krishna Arts: Handmade gold foil paintings from Bihar",
      hi: "कृष्णा आर्ट्स: बिहार की हस्तनिर्मित गोल्ड फ़ॉइल पेंटिंग",
    },
  },
  "seo.defaultDescription": {
    schema: legacyBilingual(160),
    default: {
      en: "Original handmade gold foil paintings of Radha Krishna, peacocks and more, by an artist couple from Bihar. Delivered across India and abroad.",
      hi: "बिहार के एक कलाकार दंपति की मूल हस्तनिर्मित गोल्ड फ़ॉइल पेंटिंग: राधा कृष्ण, मोर और भी बहुत कुछ। पूरे भारत और विदेश में डिलीवरी।",
    },
  },
  "seo.ogImageUrl": { schema: nullableUrl, default: "/brand/logo-full.webp" },
  "analytics.gaId": {
    schema: z
      .string()
      .trim()
      .regex(/^G-[A-Za-z0-9]{4,20}$/, "Use a GA4 measurement ID like G-XXXXXXXXXX")
      .nullable(),
    default: null,
  },
} as const;

export type SettingKey = keyof typeof SETTING_DEFINITIONS;
export type SettingValue<K extends SettingKey> = z.infer<(typeof SETTING_DEFINITIONS)[K]["schema"]>;

export const SETTING_KEYS = Object.keys(SETTING_DEFINITIONS) as SettingKey[];

/** Placeholders the owners must replace before launch (listed on the admin dashboard). */
export const OWNER_KEYS: readonly SettingKey[] = [
  "site.whatsappNumber",
  "site.phone",
  "site.email",
  "site.supportHours",
  "shipping.bihar",
  "shipping.restOfIndia",
  "shipping.international",
  "home.artistsImageUrl",
  "certificate.artistNames",
  "certificate.signatureUrl",
];

export function isSettingKey(value: string): value is SettingKey {
  return value in SETTING_DEFINITIONS;
}

/** Validates a value for a key; throws a ZodError with the schema's message when invalid. */
export function parseSetting<K extends SettingKey>(key: K, value: unknown): SettingValue<K> {
  return SETTING_DEFINITIONS[key].schema.parse(value) as SettingValue<K>;
}

/** True when a value still holds seeded dummy text. */
export function isSampleValue(value: unknown): boolean {
  if (typeof value === "string") return value.startsWith(SAMPLE_PREFIX);
  if (value && typeof value === "object") return Object.values(value).some(isSampleValue);
  return false;
}
