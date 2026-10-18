# Design

Simple, clean, elegant. White background, warm gold accent, dark text. The paintings are the colour; the UI stays quiet.

## Colours (design tokens in src/app/globals.css)
- `gold` #b8860b: buttons, links, active menu item
- `gold-dark` #8f6808: button hover, headings on light gold
- `gold-light` #f6edd2: section backgrounds, borders
- Text: gray-800 body, gray-500 secondary
- Status: green-700 success, red-600 error, amber-600 warning
Gold on white must pass contrast for text; use `gold-dark` for small text.

## Fonts
- Headings: Playfair Display (or Cormorant Garamond). Body: Poppins. Hindi: Noto Sans Devanagari (headings and body).
- Load with `next/font/google` (self-hosted, no layout shift). Only the weights we use (400, 500, 600).
- Components: shadcn/ui restyled with our tokens; icons lucide-react (stroke 1.5).

## Logo
Chosen: `docs/logo/Gemini_Generated_Image_wbvjkwwbvjkwwbvj.png` (Tanjore Krishna in a jewelled gold arch, maroon "KRISHNA ART", ribbon "Tanjore Paintings"). Name mismatch is OPEN-QUESTIONS.md #1.
- Header: crop to the emblem + wordmark, transparent background, WebP, about 48 px tall on mobile, 64 px desktop. Mobile can show the emblem only.
- Favicon / app icon: the round emblem alone (192 and 512 px PNG, plus 32 px); the full logo is unreadable that small.
- Footer and certificate: full logo.
- All logo files are uploaded through Admin > Settings > Brand, so the owners can swap them later.

## Brand accent from the logo
- `maroon` #7a1f2b (sampled from the logo lettering; confirm against the final file): headings on Home, footer background option, certificate text.
- `navy` #1e2347 (logo background): used sparingly, e.g. the "Meet the artists" band.
Gold stays the action colour; maroon is for headings, never for buttons next to gold.

## Dark mode
Header toggle (moon/sun). Warm near-black background #15110e, cream text #f5ecdc, gold #d4a537 buttons with dark text, soft rose #e8b4a0 for headings instead of maroon. All text pairs >= 7:1. Images and the emblem stay as they are; the full logo gets a cream plate. Default theme is light.

## Layout
- Mobile-first, test at 360px. Max content width 1152px (`max-w-6xl`).
- Tap targets at least 44px. Body text at least 16px.
- Product grid: 2 columns mobile, 3 tablet, 4 desktop.
- Images: 4:5 card crop, `loading="lazy"`, WebP via Cloudinary transformations, explicit width and height to avoid layout jumps.

## Size buckets (Shop filter)
Based on the longer side: Small up to 40 cm, Medium 41–75 cm, Large above 75 cm. Show sizes as "45 × 60 cm (18 × 24 in)".

## Prices
Format as ₹8,500 (Indian grouping, no decimals when whole). No strikethrough "sale" prices unless there is a real offer.

## Components
Button (primary gold, secondary outline), input with label and error text, painting card, status badge, trust icon row, empty state, loading skeleton, confirm dialog (admin deletes).

## Admin UI
Same tokens as the store, layout and components from Kratavo (06-admin-module.md). Big buttons, plain labels, confirmation before delete, success toast after save. Works on a phone, because owners will use it on mobile.

## Don't
Pop-ups, auto-playing carousels with many slides, fake countdowns or fake discounts, made-up numbers ("24,000+ sold"), more than 9 home sections (owner decision 2026-10-18), long filter lists.
