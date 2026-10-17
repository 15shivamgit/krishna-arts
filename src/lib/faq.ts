// FAQ helpers shared by the home page, /faq and tests (Admin > Settings > FAQ).

export interface FaqEntry {
  question: string;
  answer: string;
}

/** Settings value -> the visitor's language (Hindi falls back to English). */
export function localizeFaq(
  items: { question: { en: string; hi: string }; answer: { en: string; hi: string } }[],
  locale: string,
): FaqEntry[] {
  const pick = (pair: { en: string; hi: string }) =>
    locale === "hi" && pair.hi.trim() ? pair.hi : pair.en;
  return items.map((item) => ({ question: pick(item.question), answer: pick(item.answer) }));
}

/** FAQPage structured data for Google. */
export function faqJsonLd(items: FaqEntry[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}
