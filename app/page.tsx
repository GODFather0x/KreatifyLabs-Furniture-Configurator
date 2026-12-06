import ClothList from "@/components/ClothList";
import Configurator from "@/components/Configurator";
import RevealHeading from "@/components/RevealHeading";
import SmoothScroll from "@/components/SmoothScroll";
import { ARMS, ARM_OPTIONS, CHAISE_DEPTH, DEPTH, HEIGHT, SEATS, SEAT_HEIGHT, SEAT_WIDTH } from "@/lib/catalog";

const HEADING = "display text-[2.5rem] leading-[1.05] sm:text-6xl";

export default function Home() {
  return (
    <>
      <SmoothScroll />
      <a href="#build" className="skip">
        Skip to the sofa builder
      </a>
      <header className="site-header">
        <a href="#build" className="display text-[1.75rem] leading-none" aria-label="Norrow, back to the sofa builder">
          Norrow
        </a>
        <nav aria-label="Sections" className="flex gap-1">
          <a href="#cloth">Cloth</a>
          <a href="#sizes">Sizes</a>
          <a href="#delivery">Delivery</a>
        </nav>
      </header>

      <main>
        <Configurator />

        <section id="cloth" className="band" aria-labelledby="cloth-title">
          <RevealHeading id="cloth-title" text="Four cloths, seen up close" className={HEADING} />
          <p className="lede">Pick a colour here and it goes straight onto your sofa.</p>
          <ClothList />
        </section>

        <section id="sizes" className="band" aria-labelledby="sizes-title">
          <RevealHeading id="sizes-title" text="Will it fit the room?" className={HEADING} />
          <p className="lede">
            Every Sill is {DEPTH} cm deep and {HEIGHT} cm tall, with the seat {SEAT_HEIGHT} cm from the floor. A chaise takes one end to {CHAISE_DEPTH} cm deep. Turn on Sizes in the builder to see your own build measured.
          </p>
          <div className="table-wrap">
            <table>
              <caption className="sr-only">Overall width by number of seats and arm style</caption>
              <thead>
                <tr>
                  <th scope="col">Seats</th>
                  {ARMS.map((arms) => (
                    <th key={arms} scope="col">
                      {ARM_OPTIONS[arms].name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SEATS.map((seats) => (
                  <tr key={seats}>
                    <th scope="row">{seats} seats</th>
                    {ARMS.map((arms) => (
                      <td key={arms}>{seats * SEAT_WIDTH + ARM_OPTIONS[arms].width * 2} cm wide</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="delivery" className="band" aria-labelledby="delivery-title">
          <RevealHeading id="delivery-title" text="From workshop to living room" className={HEADING} />
          <dl className="steps">
            <div>
              <dt>Made after you order</dt>
              <dd>Nothing sits in a warehouse. Linen builds take about four weeks, leather about eight, and the builder shows the time for your choice.</dd>
            </div>
            <div>
              <dt>Arrives in sections</dt>
              <dd>Each seat is its own section, {SEAT_WIDTH} cm wide, so the sofa passes a standard doorway and a tight stair. Two people fit it together in the room.</dd>
            </div>
            <div>
              <dt>Covers you can change</dt>
              <dd>Linen, bouclé and wool covers unzip. Order a second set later and the same frame takes a new colour.</dd>
            </div>
          </dl>
        </section>
      </main>

      <footer className="site-footer">
        <p className="display text-4xl">Norrow</p>
        <p className="mt-4 max-w-[60ch]">Norrow and the Sill sofa are fictional. Prices, cloths, sizes and lead times on this page are sample product data, and no order or payment is taken.</p>
        <p className="mt-6">
          Designed and built by <a href="https://www.kreatifylabs.com">KreatifyLabs</a>
        </p>
      </footer>
    </>
  );
}
