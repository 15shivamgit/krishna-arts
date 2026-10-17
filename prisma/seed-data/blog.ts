// Sample blog posts (07-pages.md, Blog). "[Sample]" marks them for the owners to replace or delete
// in Admin > Blog; the storefront hides the marker. Photos are the site's placeholder images.

export interface SeedBlogPost {
  slug: string;
  type: "STORY" | "PHOTOS" | "VIDEO" | "NEWSPAPER";
  titleEn: string;
  titleHi: string;
  excerptEn: string;
  excerptHi: string;
  bodyEn: string;
  bodyHi: string;
  images: string[];
  videoUrl?: string;
  sourceName?: string;
  sourceUrl?: string;
  publishedAt: string;
  isFeatured?: boolean;
}

export const SEED_BLOG_POSTS: SeedBlogPost[] = [
  {
    slug: "how-a-gold-foil-painting-is-made",
    type: "STORY",
    titleEn: "[Sample] How a gold foil painting is made",
    titleHi: "[Sample] गोल्ड फ़ॉइल पेंटिंग कैसे बनती है",
    excerptEn:
      "From the first pencil line to the last layer of foil: a look at the two to three weeks that go into every painting.",
    excerptHi:
      "पहली पेंसिल लाइन से फ़ॉइल की आख़िरी परत तक: हर पेंटिंग में लगने वाले दो-तीन हफ़्तों की एक झलक।",
    bodyEn:
      "Every painting starts on a clean wooden board. We draw the outline by hand, the same way our teachers showed us, and fix the proportions of the figure before any colour goes on.\n\nNext comes the raised work. A paste of chalk and gum is built up in thin layers on the jewellery, the crown and the borders, so the gold catches the light from every side. Each layer must dry for a day before the next one.\n\nThen the foil. Sheets of gold foil are pressed on by hand and burnished until they shine. Only after that do we paint the faces, the clothes and the background, and set the small stones.\n\nA medium painting takes two to three weeks. When it is finished we sign it and write its certificate of authenticity, which travels with the painting to your home.",
    bodyHi:
      "हर पेंटिंग एक साफ़ लकड़ी के बोर्ड से शुरू होती है। हम हाथ से रेखाचित्र बनाते हैं, ठीक वैसे ही जैसे हमारे गुरुओं ने सिखाया, और रंग लगाने से पहले आकृति का अनुपात ठीक करते हैं।\n\nफिर उभार का काम होता है। गहनों, मुकुट और किनारों पर खड़िया और गोंद का लेप पतली परतों में चढ़ाया जाता है, ताकि सोना हर तरफ़ से चमके। हर परत को अगली परत से पहले एक दिन सूखना होता है।\n\nइसके बाद फ़ॉइल। सोने की फ़ॉइल हाथ से दबाकर लगाई जाती है और चमकने तक घिसी जाती है। उसके बाद ही चेहरे, कपड़े और पृष्ठभूमि रंगे जाते हैं और छोटे नग लगाए जाते हैं।\n\nएक मध्यम पेंटिंग में दो से तीन हफ़्ते लगते हैं। पूरी होने पर हम उस पर हस्ताक्षर करते हैं और प्रामाणिकता प्रमाणपत्र लिखते हैं, जो पेंटिंग के साथ आपके घर पहुँचता है।",
    images: [
      "/placeholders/painting-red.webp",
      "/placeholders/painting-red-detail.webp",
      "/placeholders/painting-navy-detail.webp",
      "/placeholders/painting-teal-detail.webp",
    ],
    publishedAt: "2026-09-20",
    isFeatured: true,
  },
  {
    slug: "our-stall-at-the-sonpur-mela",
    type: "PHOTOS",
    titleEn: "[Sample] Our stall at the Sonpur Mela",
    titleHi: "[Sample] सोनपुर मेले में हमारा स्टॉल",
    excerptEn:
      "Ten days, thousands of visitors and many new friends. Photos from our stall at Asia's famous cattle fair.",
    excerptHi:
      "दस दिन, हज़ारों लोग और बहुत से नए दोस्त। एशिया के मशहूर पशु मेले में हमारे स्टॉल की तस्वीरें।",
    bodyEn:
      "This year we set up our stall at the Sonpur Mela for the first time. Families stopped to watch us work on a painting right there at the stall, and many children tried pressing a sheet of gold foil themselves.\n\nThank you to everyone who visited. Here are a few photos from those ten days.",
    bodyHi:
      "इस साल हमने पहली बार सोनपुर मेले में स्टॉल लगाया। परिवार रुककर हमें स्टॉल पर ही पेंटिंग बनाते देखते रहे, और कई बच्चों ने ख़ुद सोने की फ़ॉइल दबाकर देखी।\n\nहमसे मिलने आए सभी लोगों का धन्यवाद। उन दस दिनों की कुछ तस्वीरें यहाँ हैं।",
    images: [
      "/placeholders/banner-1.webp",
      "/placeholders/painting-green.webp",
      "/placeholders/painting-plum.webp",
      "/placeholders/painting-maroon.webp",
      "/placeholders/painting-teal.webp",
      "/placeholders/banner-2.webp",
    ],
    publishedAt: "2026-08-30",
  },
  {
    slug: "watch-the-foil-being-laid",
    type: "VIDEO",
    titleEn: "[Sample] Watch the gold foil being laid",
    titleHi: "[Sample] देखिए सोने की फ़ॉइल कैसे लगती है",
    excerptEn: "A short video from our studio. Replace this link with your own YouTube video.",
    excerptHi: "हमारे स्टूडियो का एक छोटा वीडियो। इस लिंक की जगह अपना YouTube वीडियो लगाएँ।",
    bodyEn:
      "The most delicate step of all is laying the foil. One breath too strong and the sheet flies away! In this video you can see how we lift it with a soft brush and press it into place.",
    bodyHi:
      "सबसे नाज़ुक काम फ़ॉइल लगाना है। ज़रा तेज़ साँस और पन्नी उड़ जाती है! इस वीडियो में देखिए कि हम उसे मुलायम ब्रश से कैसे उठाते हैं और जगह पर दबाते हैं।",
    images: [],
    videoUrl: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
    publishedAt: "2026-08-12",
  },
  {
    slug: "featured-in-the-local-newspaper",
    type: "NEWSPAPER",
    titleEn: "[Sample] Featured in the local newspaper",
    titleHi: "[Sample] स्थानीय अख़बार में हमारी ख़बर",
    excerptEn:
      "The paper wrote about an artist couple keeping an old craft alive in Bihar. Replace this with a photo of the real cutting.",
    excerptHi:
      "अख़बार ने बिहार में एक पुरानी कला को ज़िंदा रखने वाले कलाकार दंपति के बारे में लिखा। असली कटिंग की फ़ोटो से बदलें।",
    bodyEn:
      "We were happy to see our work in the newspaper. The article tells how we started, why we paint in gold foil and what a painting means to the families who take one home.",
    bodyHi:
      "अख़बार में अपना काम देखकर हमें बहुत ख़ुशी हुई। लेख में बताया गया है कि हमने कैसे शुरुआत की, हम गोल्ड फ़ॉइल में ही क्यों पेंट करते हैं और पेंटिंग घर ले जाने वाले परिवारों के लिए उसका क्या मतलब है।",
    images: ["/placeholders/media.webp", "/placeholders/reference.webp"],
    sourceName: "Sample Daily, Patna",
    sourceUrl: "https://example.com/sample-article",
    publishedAt: "2026-07-05",
  },
  {
    slug: "a-visit-from-school-children",
    type: "STORY",
    titleEn: "[Sample] A visit from school children",
    titleHi: "[Sample] स्कूली बच्चों की हमारे स्टूडियो में यात्रा",
    excerptEn: "Forty curious students, a hundred questions and one very shiny afternoon.",
    excerptHi: "चालीस जिज्ञासु बच्चे, सौ सवाल और एक चमकदार दोपहर।",
    bodyEn:
      "A school from Patna brought forty students to our studio. They asked how long a painting takes, whether the gold is real, and if they could become painters too.\n\nThe answer to the last one is always yes.",
    bodyHi:
      "पटना के एक स्कूल से चालीस बच्चे हमारे स्टूडियो आए। उन्होंने पूछा कि एक पेंटिंग में कितना समय लगता है, क्या सोना असली है, और क्या वे भी चित्रकार बन सकते हैं।\n\nआख़िरी सवाल का जवाब हमेशा हाँ है।",
    images: ["/placeholders/painting-navy.webp", "/placeholders/painting-plum-detail.webp"],
    publishedAt: "2026-06-18",
  },
];
