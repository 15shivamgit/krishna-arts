// Page checks for a running site (docs/tasks/phase-10.md): every storefront and account page at a
// phone width (360 px) in English and Hindi, with
//   - axe accessibility rules (WCAG 2.1 A and AA: labels, alt text, contrast, names, landmarks),
//   - no sideways scrolling,
//   - no page errors and a non-error status.
// Uses an installed Edge or Chrome (no browser download).
//
// npm run check:pages
//   BASE_URL=http://localhost:3000   site to check (start it first: npm run build && npm start)
//   CHECK_EMAIL / CHECK_PASSWORD     a customer login, to also check the account pages
//   THEME=dark                       check the dark theme
//   BROWSER=chrome                   use Chrome instead of Edge
//   WIDTH=360                        viewport width in px
import AxeBuilder from "@axe-core/playwright";
import { chromium, type ConsoleMessage, type Page } from "playwright-core";

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const WIDTH = Number(process.env.WIDTH ?? 360);
const THEME = process.env.THEME === "dark" ? "dark" : "light";

function print(line: string): void {
  process.stdout.write(`${line}\n`);
}

interface Result {
  path: string;
  problems: string[];
}

async function json<T>(page: Page, path: string): Promise<T | null> {
  const response = await page.request.get(`${BASE}${path}`);
  if (!response.ok()) return null;
  const body = (await response.json()) as { success: boolean; data: T };
  return body.success ? body.data : null;
}

async function check(page: Page, path: string, expectStatus = 200): Promise<Result> {
  const problems: string[] = [];
  const errors: string[] = [];
  const onError = (error: Error) => errors.push(error.message.split("\n")[0] ?? "");
  // Console errors from our code (a missing translation logs MISSING_MESSAGE); not third parties.
  const onConsole = (message: ConsoleMessage) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (/Failed to load resource|razorpay|youtube|google/i.test(text)) return;
    errors.push(`console: ${text.split("\n")[0]?.slice(0, 200)}`);
  };
  page.on("pageerror", onError);
  page.on("console", onConsole);
  const response = await page.goto(`${BASE}${path}`, {
    waitUntil: "networkidle",
    timeout: 120_000,
  });
  await page.waitForTimeout(500);
  if (response && response.status() !== expectStatus) {
    problems.push(`status ${response.status()} (expected ${expectStatus})`);
  }
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  if (scrollWidth > innerWidth)
    problems.push(`sideways scroll (${scrollWidth}px > ${innerWidth}px)`);
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    // Third-party frames (YouTube, Razorpay) are not ours to fix.
    .exclude("iframe")
    .analyze();
  for (const violation of axe.violations) {
    const targets = violation.nodes
      .slice(0, 3)
      .map((node) => node.target.join(" "))
      .join(", ");
    problems.push(
      `axe ${violation.impact ?? ""} ${violation.id}: ${violation.help} (${violation.nodes.length}× e.g. ${targets})`,
    );
  }
  for (const error of errors) problems.push(`page error: ${error}`);
  page.off("pageerror", onError);
  page.off("console", onConsole);
  return { path, problems };
}

async function main(): Promise<void> {
  const browser = await chromium.launch({
    channel: process.env.BROWSER === "chrome" ? "chrome" : "msedge",
  });
  const context = await browser.newContext({
    viewport: { width: WIDTH, height: 800 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  });
  await context.addInitScript((theme) => {
    try {
      window.localStorage.setItem("theme", theme);
    } catch {
      // storage blocked: default theme
    }
  }, THEME);
  const page = await context.newPage();

  const paintings = await json<{ slug: string }[]>(page, "/api/paintings?limit=1");
  const slug = paintings?.[0]?.slug;
  await page.goto(`${BASE}/blog`, { waitUntil: "domcontentloaded" });
  const post = await page
    .locator('main a[href^="/blog/"]')
    .first()
    .getAttribute("href")
    .catch(() => null);
  const publicPaths = [
    "/",
    "/shop",
    ...(slug ? [`/shop/${slug}`] : []),
    "/custom-order",
    "/about",
    "/blog",
    ...(post ? [post] : []),
    "/contact",
    "/faq",
    "/shipping-policy",
    "/returns-policy",
    "/privacy-policy",
    "/terms",
    "/cart",
    "/login",
    "/register",
    "/forgot-password",
  ];

  const results: Result[] = [];
  for (const prefix of ["", "/hi"]) {
    for (const path of publicPaths) results.push(await check(page, `${prefix}${path}` || "/"));
    results.push(await check(page, `${prefix}/this-page-does-not-exist`, 404));
  }

  if (process.env.CHECK_EMAIL && process.env.CHECK_PASSWORD) {
    // The Hindi pages above saved the language choice; log in on the English page.
    await context.clearCookies({ name: "NEXT_LOCALE" });
    await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
    await page.getByLabel("Email", { exact: true }).fill(process.env.CHECK_EMAIL);
    await page.getByLabel("Password", { exact: true }).fill(process.env.CHECK_PASSWORD);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await page.waitForURL(/\/(account|admin)/, { timeout: 60_000 });
    const orders = await json<{ orderNumber: string }[]>(page, "/api/orders?limit=1");
    const requests = await json<{ requestNumber: string }[]>(page, "/api/custom-requests?limit=1");
    const accountPaths = [
      "/account",
      "/account/orders",
      "/account/wishlist",
      ...(orders?.[0] ? [`/account/orders/${orders[0].orderNumber}`] : []),
      "/account/custom-requests",
      ...(requests?.[0] ? [`/account/custom-requests/${requests[0].requestNumber}`] : []),
      "/account/addresses",
      "/account/password",
      "/checkout",
    ];
    for (const prefix of ["", "/hi"]) {
      for (const path of accountPaths) results.push(await check(page, `${prefix}${path}`));
    }
  }
  await browser.close();

  let failed = 0;
  for (const result of results) {
    if (result.problems.length === 0) {
      print(`ok    ${result.path}`);
      continue;
    }
    failed += 1;
    print(`FAIL  ${result.path}`);
    for (const problem of result.problems) print(`      - ${problem}`);
  }
  print(
    `\n${results.length - failed} of ${results.length} pages passed (${WIDTH}px, ${THEME} theme).`,
  );
  if (failed > 0) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
