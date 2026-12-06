# Furniture Configurator: the Sill sofa

A product page for a made-to-order sofa where the shopper builds the piece in 3D. Change the number of seats, add a chaise, pick a cloth, legs and arms, turn the sofa, switch on its measurements, and watch the price and lead time follow every choice. The finished build goes to an order request that the server prices again.

Norrow and the Sill sofa are fictional. Every price, cloth, size and lead time is sample data in `lib/catalog.ts`.

Designed and built by [KreatifyLabs](https://www.kreatifylabs.com).

## The buyer problem

Who buys this: the e-commerce lead at a furniture brand that sells made-to-order pieces online.

The job: get a shopper to commit to one exact build without a showroom visit. A page with a photo per colour and a size dropdown leaves the questions that stop the sale: what does this cloth look like on the four-seat version, will it fit my wall, what does it cost with the chaise. Those questions become sales chats, abandoned baskets and returns.

The one interaction that sells it: tap a cloth or a size and the real piece changes in front of you, with the total counting to its new value in the same second.

## Features

- 3D sofa built from the catalogue: 2, 3 or 4 seats, a chaise on either side, slim or wide arms, three leg finishes, optional scatter cushions. Cushions are sculpted in code: crowned tops, soft corners, piping round each seat, turned legs. New seats settle into place and the rest of the sofa moves to make room.
- Ten cloth colours across linen, bouclé, wool herringbone and leather. Each cloth type uses scanned normal, occlusion and roughness maps tiled at the real size of the scan, with sheen for cloth and a light clearcoat for leather. A generated map shows until the scan has loaded. A change of cloth sweeps across the sofa from one end to the other.
- Three settings: a daylight room (oak floor, rug, lamp, picture, and a modelled side table with a vase and a plant), a plain studio, and an evening lit by the lamp. Shadows and light from a photographed studio environment in all three.
- Controls on the model itself: add or remove a seat at the end of the sofa, add a chaise at either front corner.
- Live price with a line for every choice, plus lead time and overall size. The total counts to its new value.
- Camera views (angle, front, side and a close-up of the cloth), an opening camera move, damped drag to turn, and a Sizes switch that draws the width and depth on the floor in centimetres.
- Every build is a link: `/?seats=4&chaise=left&cloth=leather-tan&legs=walnut&arms=wide`. A bad value in a link falls back to the default for that field only.
- Order request validated in the browser and again on the server. `POST /api/quotes` works the price out from the build and never reads a total sent by the browser.
- A scale drawing of the build is what the server sends. It follows the options from the first paint, stays when WebGL is missing or data saver is on, and is all a visitor without JavaScript needs to read the page.
- Light and dark themes, reduced motion respected (parts and camera snap, the total changes at once), keyboard reachable from the first option to the order button.

## Stack

- Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4
- three.js, React Three Fiber and drei for the sofa, loaded on the first sign of interaction
- GSAP for the camera moves and the counting total, GSAP SplitText (through the React Bits `SplitText` component) for heading reveals, Lenis for smooth scrolling on mouse and trackpad
- Zod for the build and order schemas shared by the form and the route handler

## Run it

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev      # http://localhost:3000
```

Production build and checks:

```bash
npm run lint
npm run build
npm start
```

No environment variables are needed.

## Project map

| Path | Purpose |
| --- | --- |
| `app/page.tsx` | Page: header, builder, cloth, sizes, delivery, footer |
| `app/api/quotes/route.ts` | Order request endpoint: validates, prices the build on the server, returns a reference |
| `lib/catalog.ts` | Options, sizes, prices and the `quote()` function used by the page and the server |
| `lib/order.ts` | Zod schema and response types for the order request |
| `lib/useConfig.ts` | The build stored in the query string |
| `components/Configurator.tsx` | Option groups, facts and the price bar |
| `components/Stage.tsx` | Chooses between the drawing and the 3D scene, holds the view buttons |
| `components/Poster.tsx` | Front elevation of the build in SVG |
| `components/scene/SofaScene.tsx` | The WebGL scene: sofa parts, on-model controls, measurements, camera |
| `components/scene/geometry.ts` | Sculpted cushion, scatter cushion, piping and leg geometry |
| `components/scene/cloth.ts` | Cloth height fields and the normal map pass |
| `components/scene/kit.ts` | Shared textures and materials, scanned cloth loading, and the cloth colour sweep |
| `components/scene/Room.tsx` | The three settings and their light |
| `components/OrderDialog.tsx` | Order request form |
| `components/ClothList.tsx` | Close-up cloth swatches that apply a colour to the sofa |
| `components/Price.tsx` | The counting total |
| `public/assets` | Scanned cloth maps, the light environment and three prop models (about 13 MB, loaded only after the scene starts) |

## Measured results

Checked on 6 December 2026 with Playwright in headless Chromium at 390 px and 1440 px: the full flow (change size, chaise, cloth, legs and arms, confirm the total and the link, change size by keyboard, switch view, show sizes, fail validation, submit, receive a reference with the server's total, apply a cloth from the swatch list, open a link with bad values) passes with no console errors. No horizontal scroll at 360, 375, 768, 1024, 1280 or 1920 px. The heading, the drawing and all section text are present with JavaScript off.

Lighthouse 13.7 lab runs against the local production build (headless Chromium, software rendering, three runs): performance 74 to 77 on mobile and 96 to 98 on desktop, with accessibility, best practices and SEO at 100 on both. Mobile first and largest paint 0.8 s, blocking time 1.1 to 1.5 s under 4x CPU throttle. Those runs measure the page before the 3D scene starts, because the scene loads on the first pointer move, touch, key press or scroll and Lighthouse does none of those. Not tested: Safari, Firefox, real phones, and frame rate on a real GPU. The scene uses a 2048 px shadow map, physical cloth materials and 1k scanned maps of about 2 MB per cloth, so it needs checking on a mid-range phone and a slow connection before any production use.

## Assets and licences

- The sofa, the walls, the lamp and the picture frame: built in code in `components/scene`.
- Cloth scans (`public/assets/cloth`): Wool Boucle, Rough Linen and Poly Wool Herringbone by colormass and Rico Cilliers, and Leather White by Rob Tuytel, from Poly Haven (polyhaven.com), CC0. The 1k normal and occlusion-roughness-metal maps are used unchanged.
- Light environment (`public/assets/hdri`): Studio Small 09 from Poly Haven, CC0.
- Props (`public/assets/props`): Side Table 01, Ceramic Vase 01 and Potted Plant 04 from Poly Haven, CC0, as their 1k glTF downloads.
- The oak floor, the rug, the picture, the floor shadow and the stand-in cloth maps: painted to canvas in code.
- Drawing and icon: SVG written in this repository.
- Fonts: Instrument Serif and Instrument Sans, both under the SIL Open Font License 1.1, self-hosted through the `@fontsource` packages.
- `components/SplitText.tsx`: adapted from React Bits (reactbits.dev), MIT with the Commons Clause. One change from upstream is noted at the top of the file.
- three.js, React Three Fiber, drei, GSAP, Lenis, Zod, Next.js, React and Tailwind CSS under their own licences (MIT, and the standard GSAP licence).
- Code in this repository: MIT, see `LICENSE`.
