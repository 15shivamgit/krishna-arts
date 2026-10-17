// Sample catalog for development and first staging (Phase 2). Owners replace it with real
// paintings in the admin panel; titles are marked "(Sample)" so nobody mistakes them for stock.

export interface SeedCategory {
  slug: string;
  nameEn: string;
  nameHi: string;
  image: string;
  sortOrder: number;
}

export const SEED_CATEGORIES: SeedCategory[] = [
  {
    slug: "radha-krishna",
    nameEn: "Radha Krishna",
    nameHi: "राधा कृष्ण",
    image: "/placeholders/painting-navy.webp",
    sortOrder: 1,
  },
  {
    slug: "bal-krishna",
    nameEn: "Bal Krishna",
    nameHi: "बाल कृष्ण",
    image: "/placeholders/painting-teal.webp",
    sortOrder: 2,
  },
  {
    slug: "peacock",
    nameEn: "Peacock",
    nameHi: "मोर",
    image: "/placeholders/painting-maroon.webp",
    sortOrder: 3,
  },
  {
    slug: "ganesha",
    nameEn: "Ganesha",
    nameHi: "गणेश",
    image: "/placeholders/painting-red.webp",
    sortOrder: 4,
  },
];

export interface SeedPainting {
  slug: string;
  category: string;
  titleEn: string;
  titleHi: string;
  descriptionEn: string;
  descriptionHi: string;
  /** Rupees; converted to paise by the seed. */
  priceRupees: number;
  widthCm: number;
  heightCm: number;
  material: string;
  isFramed: boolean;
  weightGrams: number;
  dispatchDays: number;
  /** 0 = sold. */
  stock: number;
  isFeatured: boolean;
  palette: "navy" | "maroon" | "green" | "red" | "teal" | "plum";
}

const FOIL_CANVAS = "Gold foil on canvas";
const FOIL_BOARD = "Gold foil and stones on wooden board";

export const SEED_PAINTINGS: SeedPainting[] = [
  {
    slug: "radha-krishna-under-kadamba-sample",
    category: "radha-krishna",
    titleEn: "Radha Krishna under the Kadamba Tree (Sample)",
    titleHi: "कदंब वृक्ष के नीचे राधा कृष्ण (नमूना)",
    descriptionEn:
      "Radha and Krishna seated under a flowering kadamba tree, finished in 22-carat gold foil with hand-set stones.",
    descriptionHi:
      "फूलों से भरे कदंब वृक्ष के नीचे बैठे राधा और कृष्ण, 22 कैरेट गोल्ड फॉइल और हाथ से जड़े पत्थरों के साथ।",
    priceRupees: 18500,
    widthCm: 45.7,
    heightCm: 61,
    material: FOIL_BOARD,
    isFramed: true,
    weightGrams: 4200,
    dispatchDays: 3,
    stock: 1,
    isFeatured: true,
    palette: "navy",
  },
  {
    slug: "radha-krishna-rasleela-sample",
    category: "radha-krishna",
    titleEn: "Raas Leela (Sample)",
    titleHi: "रास लीला (नमूना)",
    descriptionEn: "The circle dance of Vrindavan in deep blue and gold.",
    descriptionHi: "वृंदावन का रास नृत्य, गहरे नीले और सुनहरे रंग में।",
    priceRupees: 32000,
    widthCm: 76.2,
    heightCm: 101.6,
    material: FOIL_BOARD,
    isFramed: true,
    weightGrams: 9000,
    dispatchDays: 5,
    stock: 1,
    isFeatured: true,
    palette: "plum",
  },
  {
    slug: "radha-krishna-swing-sample",
    category: "radha-krishna",
    titleEn: "Radha Krishna on the Swing (Sample)",
    titleHi: "झूले पर राधा कृष्ण (नमूना)",
    descriptionEn: "A playful jhula scene with peacocks and lotus borders.",
    descriptionHi: "मोर और कमल की किनारी के साथ झूले का सुंदर दृश्य।",
    priceRupees: 12500,
    widthCm: 30.5,
    heightCm: 40.6,
    material: FOIL_CANVAS,
    isFramed: false,
    weightGrams: 1200,
    dispatchDays: 3,
    stock: 0,
    isFeatured: false,
    palette: "maroon",
  },
  {
    slug: "bal-krishna-butter-sample",
    category: "bal-krishna",
    titleEn: "Makhan Chor Bal Krishna (Sample)",
    titleHi: "माखन चोर बाल कृष्ण (नमूना)",
    descriptionEn: "Little Krishna with a pot of butter, in Tanjore style with gold relief work.",
    descriptionHi: "मक्खन की मटकी के साथ बाल कृष्ण, तंजौर शैली में सुनहरी उभरी कारीगरी।",
    priceRupees: 9500,
    widthCm: 30.5,
    heightCm: 38,
    material: FOIL_BOARD,
    isFramed: true,
    weightGrams: 2500,
    dispatchDays: 3,
    stock: 1,
    isFeatured: true,
    palette: "teal",
  },
  {
    slug: "bal-krishna-cradle-sample",
    category: "bal-krishna",
    titleEn: "Krishna in the Cradle (Sample)",
    titleHi: "पालने में कृष्ण (नमूना)",
    descriptionEn: "Baby Krishna resting in a golden cradle.",
    descriptionHi: "सुनहरे पालने में आराम करते बाल कृष्ण।",
    priceRupees: 7500,
    widthCm: 25.4,
    heightCm: 30.5,
    material: FOIL_CANVAS,
    isFramed: false,
    weightGrams: 800,
    dispatchDays: 2,
    stock: 1,
    isFeatured: false,
    palette: "green",
  },
  {
    slug: "bal-krishna-flute-sample",
    category: "bal-krishna",
    titleEn: "Krishna with Flute (Sample)",
    titleHi: "बाँसुरी के साथ कृष्ण (नमूना)",
    descriptionEn: "Krishna playing the flute under an ornate arch.",
    descriptionHi: "सजे हुए मेहराब के नीचे बाँसुरी बजाते कृष्ण।",
    priceRupees: 15000,
    widthCm: 40.6,
    heightCm: 50.8,
    material: FOIL_BOARD,
    isFramed: true,
    weightGrams: 3500,
    dispatchDays: 4,
    stock: 0,
    isFeatured: false,
    palette: "navy",
  },
  {
    slug: "peacock-feather-gold-sample",
    category: "peacock",
    titleEn: "Golden Peacock Feather (Sample)",
    titleHi: "सुनहरा मोर पंख (नमूना)",
    descriptionEn: "A single peacock feather in gold foil on a deep maroon ground.",
    descriptionHi: "गहरे मरून पृष्ठभूमि पर गोल्ड फॉइल में एक मोर पंख।",
    priceRupees: 4500,
    widthCm: 30.5,
    heightCm: 40.6,
    material: FOIL_CANVAS,
    isFramed: false,
    weightGrams: 700,
    dispatchDays: 2,
    stock: 1,
    isFeatured: true,
    palette: "maroon",
  },
  {
    slug: "peacock-pair-sample",
    category: "peacock",
    titleEn: "Pair of Peacocks (Sample)",
    titleHi: "मोर का जोड़ा (नमूना)",
    descriptionEn: "Two peacocks facing each other among lotus vines.",
    descriptionHi: "कमल की बेलों के बीच आमने-सामने दो मोर।",
    priceRupees: 11000,
    widthCm: 50.8,
    heightCm: 40.6,
    material: FOIL_CANVAS,
    isFramed: true,
    weightGrams: 2200,
    dispatchDays: 3,
    stock: 1,
    isFeatured: true,
    palette: "green",
  },
  {
    slug: "peacock-dance-sample",
    category: "peacock",
    titleEn: "Dancing Peacock (Sample)",
    titleHi: "नाचता मोर (नमूना)",
    descriptionEn: "A peacock in full display, large statement piece for a living room.",
    descriptionHi: "पूरे पंख फैलाए नाचता मोर, बैठक के लिए बड़ी पेंटिंग।",
    priceRupees: 26000,
    widthCm: 61,
    heightCm: 91.4,
    material: FOIL_BOARD,
    isFramed: true,
    weightGrams: 7000,
    dispatchDays: 5,
    stock: 1,
    isFeatured: false,
    palette: "teal",
  },
  {
    slug: "ganesha-lotus-sample",
    category: "ganesha",
    titleEn: "Ganesha on Lotus (Sample)",
    titleHi: "कमल पर गणेश (नमूना)",
    descriptionEn: "Lord Ganesha seated on a lotus, a popular gift for griha pravesh.",
    descriptionHi: "कमल पर विराजमान भगवान गणेश, गृह प्रवेश के लिए लोकप्रिय उपहार।",
    priceRupees: 8500,
    widthCm: 30.5,
    heightCm: 40.6,
    material: FOIL_BOARD,
    isFramed: true,
    weightGrams: 2400,
    dispatchDays: 3,
    stock: 1,
    isFeatured: true,
    palette: "red",
  },
  {
    slug: "ganesha-mini-sample",
    category: "ganesha",
    titleEn: "Mini Ganesha (Sample)",
    titleHi: "छोटे गणेश (नमूना)",
    descriptionEn: "A small Ganesha for a puja room or desk.",
    descriptionHi: "पूजा घर या मेज़ के लिए छोटे गणेश।",
    priceRupees: 3500,
    widthCm: 20.3,
    heightCm: 25.4,
    material: FOIL_CANVAS,
    isFramed: false,
    weightGrams: 400,
    dispatchDays: 2,
    stock: 0,
    isFeatured: false,
    palette: "plum",
  },
  {
    slug: "ganesha-durbar-sample",
    category: "ganesha",
    titleEn: "Ganesha Durbar (Sample)",
    titleHi: "गणेश दरबार (नमूना)",
    descriptionEn: "Ganesha with Riddhi and Siddhi in an ornate gold durbar.",
    descriptionHi: "सुनहरे दरबार में ऋद्धि-सिद्धि के साथ गणेश।",
    priceRupees: 21000,
    widthCm: 50.8,
    heightCm: 61,
    material: FOIL_BOARD,
    isFramed: true,
    weightGrams: 5200,
    dispatchDays: 4,
    stock: 0,
    isFeatured: false,
    palette: "red",
  },
];
