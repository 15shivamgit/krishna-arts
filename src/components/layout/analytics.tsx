import Script from "next/script";

// Google Analytics 4 (docs/tasks/phase-10.md), only when Admin > Settings > SEO has an ID. It
// loads after the page is idle so it never slows the first view; GA4 counts page changes in the
// app by itself (enhanced measurement). The admin panel has its own layout and is never tracked.
export function Analytics({ gaId }: { gaId: string | null }) {
  if (!gaId) return null;
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`}
        strategy="lazyOnload"
      />
      <Script id="ga-init" strategy="lazyOnload">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(gaId)},{anonymize_ip:true});`}
      </Script>
    </>
  );
}
