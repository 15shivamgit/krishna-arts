// Sample home and About content. Every text starts with "[Sample]" so the dashboard can list what
// the owners still have to replace (settings-schema.ts, SAMPLE_PREFIX).

export const SEED_BANNERS = [
  {
    imageUrl: "/placeholders/banner-1.webp",
    titleEn: "[Sample] Handmade gold foil paintings",
    titleHi: "[Sample] हस्तनिर्मित गोल्ड फॉइल पेंटिंग",
    subtitleEn: "Original art from Bihar, made by hand.",
    subtitleHi: "बिहार की मूल कला, हाथ से बनी।",
    ctaLabelEn: "Shop now",
    ctaLabelHi: "अभी खरीदें",
    ctaHref: "/shop",
    sortOrder: 1,
  },
  {
    imageUrl: "/placeholders/banner-2.webp",
    titleEn: "[Sample] A painting made just for you",
    titleHi: "[Sample] सिर्फ आपके लिए बनी पेंटिंग",
    subtitleEn: "Share your idea and we will paint it.",
    subtitleHi: "अपना विचार बताइए, हम उसे रंगों में उतारेंगे।",
    ctaLabelEn: "Order a custom painting",
    ctaLabelHi: "कस्टम पेंटिंग बनवाएँ",
    ctaHref: "/custom-order",
    sortOrder: 2,
  },
];

export const SEED_MEDIA = [
  {
    type: "NEWS" as const,
    titleEn: "[Sample] Featured on a regional news channel",
    titleHi: "[Sample] क्षेत्रीय समाचार चैनल पर दिखाया गया",
    url: null,
    date: "2025-08-15",
    sortOrder: 1,
  },
  {
    type: "MELA" as const,
    titleEn: "[Sample] Stall at the Sonpur Mela",
    titleHi: "[Sample] सोनपुर मेले में स्टॉल",
    url: null,
    date: "2025-11-20",
    sortOrder: 2,
  },
  {
    type: "VISIT" as const,
    titleEn: "[Sample] Visit by the Chief Minister of Bihar",
    titleHi: "[Sample] बिहार के मुख्यमंत्री का आगमन",
    url: null,
    date: "2025-03-10",
    sortOrder: 3,
  },
  {
    type: "MELA" as const,
    titleEn: "[Sample] Saras Mela, Patna",
    titleHi: "[Sample] सरस मेला, पटना",
    url: null,
    date: "2024-12-12",
    sortOrder: 4,
  },
];

export const SEED_TESTIMONIALS = [
  {
    name: "[Sample] Priya S.",
    city: "Patna",
    quoteEn:
      "The Radha Krishna painting is even more beautiful in person. It arrived safely packed.",
    quoteHi: "राधा कृष्ण की पेंटिंग सामने से और भी सुंदर है। बहुत अच्छी पैकिंग में पहुँची।",
    sortOrder: 1,
  },
  {
    name: "[Sample] Rahul M.",
    city: "Bengaluru",
    quoteEn: "Ordered a custom Ganesha for our new home. They kept me updated at every step.",
    quoteHi: "नए घर के लिए गणेश जी की पेंटिंग बनवाई। हर कदम पर जानकारी देते रहे।",
    sortOrder: 2,
  },
  {
    name: "[Sample] Anita K.",
    city: "London",
    quoteEn: "Shipped to the UK without any damage. The gold work shines beautifully.",
    quoteHi: "बिना किसी नुकसान के यूके पहुँची। सुनहरा काम बहुत चमकता है।",
    sortOrder: 3,
  },
];
