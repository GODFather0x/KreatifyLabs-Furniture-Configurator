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

**Sculpted in code, not a modelled file.** Every upholstered part comes from one function: a subdivided box rounded at its edges, with each face swelled like a filled cushion and its vertices shaded darker low down where cushions sit in their own shade. Seat width, arm width and chaise depth are the same numbers the price and the size table read, so a change to the catalogue changes the model, the drawing and the measurements at once, and there is no model file to download. The cost is the last tenth of realism: no stitched seams, no creases from use. A production page would add artist-modelled meshes and keep this as the logic that places them.

**Scanned cloth at real scale.** Each cloth type uses a scanned normal map and an occlusion and roughness map from Poly Haven, tiled at the measured size of the scan, so a bouclé loop or a linen thread is the size it would be on a real sofa. Cloth takes sheen, leather takes a light clearcoat. Colour is not baked into the scan: all upholstery shares one material whose colour is a sweep between the old cloth and the new along the length of the sofa, which is what lets ten colours share four scans and makes a cloth change travel across the piece. Scans load the first time a cloth is chosen and a generated map stands in until then. The cost: about 2 MB per cloth type, and a tinted scan is the right kind of surface, not one named fabric from a mill.

**A room, because scale is the question.** A sofa on a blank backdrop says nothing about size. The default setting is a daylight room with a rug, a lamp and a side table, and the studio and evening settings are one tap away. Light is a sun with a shadow map, a sky light and a photographed studio environment for reflections. The side table, vase and plant are modelled assets; the rest of the room is built in code. The cost is a heavier scene than a studio shot, which is why the phone layout hides the on-model controls and why real-device testing is listed as not done.

**Controls on the object.** Adding a seat or a chaise can be done on the sofa itself as well as in the panel. Both routes write the same build, so the price and the link follow either one.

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
