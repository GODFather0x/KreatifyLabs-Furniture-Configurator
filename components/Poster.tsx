import { ARM_OPTIONS, LEG_OPTIONS, SEAT_WIDTH, findCloth, type Config } from "@/lib/catalog";

/**
 * Front elevation drawn from the build, in centimetres. It is what the server sends, what shows while
 * the 3D scene loads, and what stays when WebGL is missing or data saver is on.
 */
export default function Poster({ config }: { config: Config }) {
  const cloth = findCloth(config.cloth).hex;
  const arm = ARM_OPTIONS[config.arms].width;
  const inner = config.seats * SEAT_WIDTH;
  const width = inner + arm * 2;
  const left = -width / 2;
  const chaise = config.chaise === "none" ? -1 : config.chaise === "left" ? 0 : config.seats - 1;
  const feet = [left + 9, width / 2 - 9, ...(config.seats === 4 ? [0] : [])];

  return (
    <svg viewBox="-200 -8 400 112" role="img" aria-label={`Front view of the Sill sofa, ${config.seats} seats, ${width} cm wide`} className="h-full w-full">
      <ellipse cx="0" cy="97" rx={width / 2 + 16} ry="5" fill="var(--ink)" opacity="0.14" />
      {feet.map((x) => (
        <rect key={x} x={x - 2.5} y="84" width="5" height="13" rx="1.5" fill={LEG_OPTIONS[config.legs].hex} />
      ))}
      <g fill={cloth} stroke="var(--ink)" strokeOpacity="0.28" strokeWidth="0.6">
        <rect x={left} y="38" width={width} height="46" rx="5" />
        {Array.from({ length: config.seats }, (_, index) => {
          const x = left + arm + index * SEAT_WIDTH;
          return (
            <g key={index}>
              <rect x={x + 1} y="9" width={SEAT_WIDTH - 2} height="44" rx="8" />
              <rect x={x + 0.5} y={index === chaise ? 49 : 51} width={SEAT_WIDTH - 1} height={index === chaise ? 23 : 20} rx="6" />
            </g>
          );
        })}
        <rect x={left} y="36" width={arm} height="48" rx={Math.min(5, arm / 2.4)} />
        <rect x={width / 2 - arm} y="36" width={arm} height="48" rx={Math.min(5, arm / 2.4)} />
      </g>
    </svg>
  );
}
