# Flyer Maker

`/admin/flyer` turns Jen's current cookies into a printable, shareable flyer. It is signed-in only (same check as `/admin/products`) and is linked from the top of Products ("Make a flyer"), the desktop header ("Flyer") and the phone "More" sheet ("Make a flyer").

## What it uses

- Cookies: `products` with `is_active = true`, in `sort_order`. Each has a checkbox on the page, all ticked by default (up to 12). Unticking only affects this flyer; nothing on the page writes to products or website content.
- Words: `orderInstructions`, `fulfillmentInfo`, `serviceArea` and `publicEmail` from the published website content, with friendly defaults when ordering or pickup text is blank.
- A QR code for https://jensgourmetbites.com, drawn in the browser with the `qrcode` package.

## Looks

- 6 themes built from the site palette: Recipe Card, Bake Sale, Cookie Jar, Farmers Market, Sweet & Simple, Holiday. Holiday is the starting look in November and December (Georgia time) and only comes up in "New look" during those months.
- 3 layouts: Cookie cards (grid), Star cookie (one big cookie, featured first, plus a list) and Snapshots (taped polaroids).
- "New look" changes theme, layout and headline every tap and never repeats a combination already shown during the visit. Sprinkles/snowflakes, tape and a stamp are shuffled too.
- Headline and an optional one-line note are editable.

## Fitting on one page

The flyer is drawn at 816 × 1056 CSS px (8.5 × 11 in at 96 per inch) with 0.54 in margins. After every change it shrinks type in small steps until nothing overflows, using separate factors for the heading and order details, the cookies, and the Star cookie card. Long names wrap; long order and pickup text is cut to a few lines.

## Downloads

- **Download PDF**: one portrait US Letter page, rendered at 300 per inch (2550 × 3300) with `html-to-image` and placed full-page with `jsPDF`.
- **Save image**: 1080 × 1400 PNG. Where the phone supports sharing files, it opens the share sheet; if the phone asks for another tap, a "Tap to share" button appears; otherwise it downloads.
- Product photos are loaded with `crossOrigin="anonymous"` and copied into the page before export so they appear in both files. Fonts are embedded from a hidden font sample, because the flyer refers to fonts through CSS variables.

No database migrations, environment variables or paid services are involved.

## Validation

- `npm run lint`, `npx tsc --noEmit`, `npm run build` and `npm run test:flyer` pass.
- A local harness with sample cookies (photos served from another origin, one cookie without a photo, a very long name, and long ordering/pickup text plus a note) checked all 6 themes × 3 layouts with 1, 4 and 12 cookies: no overflow and everything stays inside the margins.
- The PDF opens as one 8.5 × 11 in page; the PNG is 1080 × 1400; the QR code in both decodes to https://jensgourmetbites.com. Ten "New look" taps gave ten different looks. Signed out, `/admin/flyer` redirects to `/admin/login`.
- Not yet checked on a physical iPhone; the share sheet was exercised with a simulated `navigator.share`.

| Holiday · Cookie cards | Bake Sale · Star cookie | Recipe Card · Snapshots |
| --- | --- | --- |
| ![Holiday flyer](flyer-maker/flyer-1.jpg) | ![Bake Sale flyer](flyer-maker/flyer-2.jpg) | ![Recipe Card flyer](flyer-maker/flyer-3.jpg) |

Screenshots use sample cookies cropped from the site's hero photo, not live catalog data.
