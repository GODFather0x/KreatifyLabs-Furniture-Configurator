# Case study: a sofa page that closes the questions a showroom would

## Problem

Made-to-order furniture is sold on confidence. The shopper is asked to pay four figures for an object that does not exist yet, in a size and cloth they have never seen together. A typical product page answers with a gallery and a set of dropdowns, and leaves the shopper to imagine the result. The gaps show up as sales chats ("do you have a photo of the green one with the chaise?"), abandoned baskets and returns that cost a made-to-order brand far more than they cost a stockist.

The buyer of this page is the brand's e-commerce lead. Their measure is how many visitors reach an order with one exact build, and how few of those orders come back.

## Approach

One object, one panel, one number.

1. **The piece is the page.** The sofa takes the whole first screen beside the options. There is no hero above it and nothing to scroll past before the product can be changed.
2. **Every option changes the object and the price together.** Seats settle in, the cloth shifts colour across the whole piece, and the total counts to its new value. The shopper never has to press an update button or read a table to learn what a choice cost.
3. **Fit is answered on the object.** The Sizes switch draws the width and depth on the floor under the sofa, in the front view where they are easiest to read against a wall measurement.
4. **The build is a link and then an order.** The query string holds the whole build, so it can be sent to a partner or a sales agent. The order request carries the build, not a total.

## Key decisions and tradeoffs

**Parts in code, not a modelled file.** The sofa is assembled from rounded boxes sized by the catalogue: seat width, arm width and chaise depth are the same numbers the price and the size table read. A change to the catalogue changes the model, the drawing and the measurements at once, and there is no model file to download. The cost is realism. A production page would use modelled cushions with seams and a baked surface, and this approach would stay as the layout logic that places them.

**One shared cloth material.** All upholstered parts use one material whose colour eases to the chosen cloth, with a small bump pattern per cloth type painted to a canvas. Texture coordinates are rewritten from each part's real size so the weave keeps one scale on a long base and a small cushion. The cost: no scanned fabric, so bouclé reads as texture, not as that exact bouclé.

**No environment map and no shadow maps.** Lighting is two directional lights and a hemisphere light, and the ground shadow is a painted gradient that scales with the sofa. This removed a cube map pass from startup and keeps a frame cheap on a phone. The cost is that leather has soft highlights and no reflections of a room.

**The scene loads on first interaction, and the drawing is real.** three.js is the heaviest thing on the page. It loads on the first pointer move, touch, key press or scroll. Until then the visitor sees a scale drawing that already follows the options, so the page is usable from the first paint and stays usable without WebGL. The cost: a phone visitor who only looks sees the drawing until they touch the screen, and there is a short swap from drawing to scene.

**Render on demand.** The canvas draws a frame only while something is moving. A still sofa costs no battery. The cost is that every animation has to ask for its own frames, which is why the moving parts share one small helper.

**The server owns the price.** `quote()` lives in one module. The page calls it for display and the route handler calls it again on the validated build. A total in the request body is ignored. The cost is nothing; the alternative is a shopper editing a number in the browser.

**State in the URL, validated per field.** A link with one bad value keeps the good ones. The server renders the default build and the client corrects it after hydration, so a deep link redraws once. Reading the query on the server would remove that and make the page dynamic; for a product page served from a CDN, static won.

**Native radio inputs and a native dialog.** Option groups are radio inputs with styled labels, so arrow keys, focus and screen reader grouping come from the browser. The order form is a `<dialog>`, which brings focus trapping and Escape without a dependency.

## What a production version would add

- **A real catalogue and stock of cloth.** Options, prices and lead times from the brand's commerce platform or ERP, with a cloth that has run out shown as unavailable instead of offered.
- **Checkout.** The order request would become a basket line with a deposit, an idempotency key on the request, rate limiting and a confirmation email. Requests are kept in process memory here and do not survive a restart.
- **Modelled and scanned assets.** Compressed glTF cushions and frame, scanned cloth with proper surface maps, loaded by quality tier for the device.
- **View in your room.** USDZ and glTF exports of the chosen build for AR on phones.
- **Cloth samples.** A free sample request from any swatch, since touch is the last doubt a screen cannot settle.
- **Analytics on the funnel that matters.** Option changed, sizes opened, link copied, order opened, order sent, by build, so the e-commerce lead can see which builds attract interest and which stall.
- **Device testing.** Frame rate and memory on real mid-range phones, plus Safari and Firefox, before launch.
