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

/** One question and answer for the FAQ (home page and /faq). English is required. */
const faqItem = z.object({
  question: z.object({
    en: z.string().trim().min(3, "Write the question in English.").max(200),
    hi: shortText(200),
  }),
  answer: z.object({
    en: z.string().trim().min(3, "Write the answer in English.").max(1500),
    hi: shortText(1500),
  }),
});
export const MAX_FAQ_ITEMS = 30;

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
  // Thin bar above the header on every storefront page; hidden while the English text is empty.
  "header.announcement": { schema: bilingual(140), default: { en: "", hi: "" } },
  "header.announcementHref": { schema: nullableUrl, default: null },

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

  // ---------- FAQ ----------
  // Shown on the home page (first 6, above the footer) and in full on /faq, in this order.
  "faq.items": {
    schema: z.array(faqItem).max(MAX_FAQ_ITEMS, `Add at most ${MAX_FAQ_ITEMS} questions.`),
    default: [
      {
        question: {
          en: "Are the paintings really handmade?",
          hi: "क्या पेंटिंग सच में हाथ से बनी हैं?",
        },
        answer: {
          en: "Yes. Every painting is made by hand by our artist couple in Bihar, from the first drawing to the last layer of gold foil. No two are exactly alike.",
          hi: "हाँ। हर पेंटिंग बिहार में हमारे कलाकार दंपति हाथ से बनाते हैं, पहली रेखा से सोने की फ़ॉइल की आख़िरी परत तक। कोई दो पेंटिंग बिल्कुल एक जैसी नहीं होतीं।",
        },
      },
      {
        question: {
          en: "Does every painting come with a certificate?",
          hi: "क्या हर पेंटिंग के साथ प्रमाणपत्र मिलता है?",
        },
        answer: {
          en: "Yes. Each painting comes with a signed certificate of authenticity. You can also download it from My orders once the order is delivered.",
          hi: "हाँ। हर पेंटिंग के साथ हस्ताक्षरित प्रामाणिकता प्रमाणपत्र मिलता है। ऑर्डर पहुँचने के बाद आप इसे 'मेरे ऑर्डर' से डाउनलोड भी कर सकते हैं।",
        },
      },
      {
        question: {
          en: "How long does delivery take?",
          hi: "डिलीवरी में कितना समय लगता है?",
        },
        answer: {
          en: "Each painting page shows when it ships. After that, delivery usually takes 3 to 7 days within India. We email you the courier and tracking number as soon as it ships.",
          hi: "हर पेंटिंग के पेज पर लिखा है कि वह कब भेजी जाएगी। उसके बाद भारत में डिलीवरी में आम तौर पर 3 से 7 दिन लगते हैं। भेजते ही हम आपको कूरियर और ट्रैकिंग नंबर ईमेल करते हैं।",
        },
      },
      {
        question: {
          en: "How do I pay? Is Cash on Delivery available?",
          hi: "भुगतान कैसे करें? क्या कैश ऑन डिलीवरी है?",
        },
        answer: {
          en: "You pay online through Razorpay: UPI, cards and net banking. Cash on Delivery is not available, because every painting is one of a kind.",
          hi: "भुगतान Razorpay से ऑनलाइन होता है: UPI, कार्ड और नेट बैंकिंग। कैश ऑन डिलीवरी उपलब्ध नहीं है, क्योंकि हर पेंटिंग अनोखी होती है।",
        },
      },
      {
        question: {
          en: "Can I cancel or return my order?",
          hi: "क्या मैं ऑर्डर रद्द या वापस कर सकता/सकती हूँ?",
        },
        answer: {
          en: "You can cancel free of charge before the order is packed, from My orders. Ready-made paintings can be returned within 7 days of delivery if unused and in the original packaging. Custom paintings cannot be returned. Refunds go to the original payment method within 7 working days.",
          hi: "पैक होने से पहले आप 'मेरे ऑर्डर' से मुफ़्त में ऑर्डर रद्द कर सकते हैं। तैयार पेंटिंग डिलीवरी के 7 दिनों में लौटाई जा सकती है, अगर इस्तेमाल न हुई हो और असली पैकिंग में हो। कस्टम पेंटिंग वापस नहीं होती। रिफ़ंड 7 कामकाजी दिनों में उसी तरीके से वापस आता है।",
        },
      },
      {
        question: {
          en: "What if my painting arrives damaged?",
          hi: "अगर पेंटिंग टूटी हुई पहुँचे तो?",
        },
        answer: {
          en: "Tell us within 48 hours of delivery with unboxing photos or a video, on WhatsApp or by email. We will replace the painting or refund you in full.",
          hi: "डिलीवरी के 48 घंटों के अंदर अनबॉक्सिंग की फ़ोटो या वीडियो के साथ WhatsApp या ईमेल पर बताइए। हम पेंटिंग बदल देंगे या पूरा पैसा लौटा देंगे।",
        },
      },
      {
        question: {
          en: "Can you make a painting just for me?",
          hi: "क्या आप मेरे लिए ख़ास पेंटिंग बना सकते हैं?",
        },
        answer: {
          en: "Yes. Send your idea from the Custom order page. We reply with a price and the time needed; you pay an advance and we start painting. You pay the balance when it is ready.",
          hi: "हाँ। 'कस्टम ऑर्डर' पेज से अपना विचार भेजिए। हम कीमत और लगने वाला समय बताएँगे; आप एडवांस देंगे और हम पेंटिंग शुरू करेंगे। तैयार होने पर बाकी रकम देनी होती है।",
        },
      },
      {
        question: {
          en: "How do I take care of a gold foil painting?",
          hi: "गोल्ड फ़ॉइल पेंटिंग की देखभाल कैसे करें?",
        },
        answer: {
          en: "Hang it away from direct sunlight and damp walls. Dust it gently with a soft, dry cloth. Never use water or cleaning sprays on it.",
          hi: "इसे सीधी धूप और सीलन वाली दीवार से दूर लगाइए। मुलायम सूखे कपड़े से हल्के हाथ से धूल साफ़ कीजिए। इस पर कभी पानी या सफ़ाई वाला स्प्रे मत लगाइए।",
        },
      },
    ],
  },

  // ---------- Legal (footer) ----------
  // Shown in the footer only when filled (Consumer Protection (E-Commerce) Rules: business
  // address, GSTIN and a grievance officer).
  "legal.address": { schema: nullableText(300), default: null },
  "legal.gstin": {
    schema: z
      .string()
      .trim()
      .toUpperCase()
      .regex(
        /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/,
        "Use a 15-character GSTIN, e.g. 10ABCDE1234F1Z5",
      )
      .nullable(),
    default: null,
  },
  "legal.grievanceName": { schema: nullableText(120), default: null },
  "legal.grievanceEmail": { schema: z.email().max(191).nullable(), default: null },
  "legal.grievancePhone": { schema: nullableText(30), default: null },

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
  // "Artist's pick" on Home: a painting's web address (slug); empty = first available featured.
  "home.spotlightSlug": {
    schema: z
      .string()
      .trim()
      .max(160)
      .regex(/^[a-z0-9-]+$/, "Choose a painting from the list.")
      .nullable(),
    default: null,
  },
  // Awards band on Home. Defaults from the owners' visiting card (2026-10-18).
  "home.awards": {
    schema: z.array(bilingual(80)).max(6),
    default: [
      { en: "Patna Saras Praman Patra, 2022", hi: "पटना सरस प्रमाण पत्र, 2022" },
      { en: "NRLM Award and Puraskar, 2025", hi: "एनआरएलएम अवार्ड और पुरस्कार, 2025" },
      {
        en: "Artisan card, Ministry of Textiles, Government of India",
        hi: "कारीगर पहचान पत्र, वस्त्र मंत्रालय, भारत सरकार",
      },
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
