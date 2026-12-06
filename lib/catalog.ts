import { z } from "zod";

/** Sample catalogue for the fictional Sill sofa. Money is in pence so totals never touch floats. */

export type ClothKind = "linen" | "boucle" | "wool" | "leather";

export const SEATS = [2, 3, 4] as const;
export const CHAISES = ["none", "left", "right"] as const;
export const ARMS = ["slim", "wide"] as const;
export const LEGS = ["oak", "walnut", "steel"] as const;
export const SCATTERS = ["none", "pair"] as const;

export type Seats = (typeof SEATS)[number];
export type Chaise = (typeof CHAISES)[number];
export type Arms = (typeof ARMS)[number];
export type Legs = (typeof LEGS)[number];
export type Scatter = (typeof SCATTERS)[number];

export const BASE_PRICE: Record<Seats, number> = { 2: 148000, 3: 189000, 4: 234000 };
export const CHAISE_PRICE = 42000;
export const SCATTER_PRICE = 9000;

export const CLOTH_KINDS: Record<ClothKind, { name: string; perSeat: number; weeks: number; note: string }> = {
  linen: { name: "Washed linen", perSeat: 0, weeks: 4, note: "Cool and matte. Covers unzip for cleaning." },
  boucle: { name: "Bouclé", perSeat: 6500, weeks: 5, note: "Looped wool blend with a deep, soft surface." },
  wool: { name: "Wool herringbone", perSeat: 9500, weeks: 6, note: "A dense herringbone weave. Hard-wearing." },
  leather: { name: "Aniline leather", perSeat: 22000, weeks: 8, note: "Full grain. Marks and softens with use." },
};

export const CLOTHS = [
  { id: "linen-chalk", kind: "linen", name: "Chalk", hex: "#d8d5ca" },
  { id: "linen-fjord", kind: "linen", name: "Fjord", hex: "#5d7482" },
  { id: "linen-moss", kind: "linen", name: "Moss", hex: "#66714f" },
  { id: "boucle-oat", kind: "boucle", name: "Oat", hex: "#cdbfa5" },
  { id: "boucle-ember", kind: "boucle", name: "Ember", hex: "#b4502c" },
  { id: "boucle-ink", kind: "boucle", name: "Ink", hex: "#2c3542" },
  { id: "wool-slate", kind: "wool", name: "Slate", hex: "#6c7278" },
  { id: "wool-plum", kind: "wool", name: "Plum", hex: "#5b384a" },
  { id: "leather-tan", kind: "leather", name: "Tan", hex: "#9a5d33" },
  { id: "leather-black", kind: "leather", name: "Black", hex: "#242120" },
] as const satisfies readonly { id: string; kind: ClothKind; name: string; hex: string }[];

export type ClothId = (typeof CLOTHS)[number]["id"];
const CLOTH_IDS = CLOTHS.map((cloth) => cloth.id) as [ClothId, ...ClothId[]];

export const LEG_OPTIONS: Record<Legs, { name: string; price: number; hex: string }> = {
  oak: { name: "Oiled oak", price: 0, hex: "#c7a476" },
  walnut: { name: "Walnut", price: 8000, hex: "#5a3a27" },
  steel: { name: "Blackened steel", price: 12000, hex: "#232527" },
};

export const ARM_OPTIONS: Record<Arms, { name: string; price: number; width: number }> = {
  slim: { name: "Slim arms", price: 0, width: 12 },
  wide: { name: "Wide arms", price: 9000, width: 24 },
};

/** Sizes in centimetres. The 3D scene and the drawing both read these. */
export const SEAT_WIDTH = 78;
export const DEPTH = 96;
export const CHAISE_DEPTH = 158;
export const HEIGHT = 88;
export const SEAT_HEIGHT = 47;

export const configSchema = z.object({
  seats: z.union([z.literal(2), z.literal(3), z.literal(4)]),
  chaise: z.enum(CHAISES),
  cloth: z.enum(CLOTH_IDS),
  legs: z.enum(LEGS),
  arms: z.enum(ARMS),
  scatter: z.enum(SCATTERS),
});

export type Config = z.infer<typeof configSchema>;

export const DEFAULT_CONFIG: Config = { seats: 3, chaise: "none", cloth: "boucle-oat", legs: "oak", arms: "slim", scatter: "pair" };

/** The colour of the contrast scatter cushion that goes with each cloth. */
export function accentFor(id: ClothId) {
  const cloth = findCloth(id);
  const pick = (first: ClothId, second: ClothId) => findCloth(id === first ? second : first).hex;
  return { contrast: pick(cloth.hex < "#8" ? "boucle-oat" : "boucle-ember", "linen-fjord"), calm: pick("linen-chalk", "wool-slate") };
}

export function findCloth(id: ClothId) {
  return CLOTHS.find((cloth) => cloth.id === id) ?? CLOTHS[0];
}

export interface Quote {
  lines: { label: string; detail: string; amount: number }[];
  total: number;
  weeks: number;
  width: number;
  depth: number;
}

/** The single source of truth for price, lead time and size. The quote endpoint calls this again on the server. */
export function quote(config: Config): Quote {
  const cloth = findCloth(config.cloth);
  const kind = CLOTH_KINDS[cloth.kind];
  const legs = LEG_OPTIONS[config.legs];
  const arms = ARM_OPTIONS[config.arms];
  const hasChaise = config.chaise !== "none";

  const lines: Quote["lines"] = [
    { label: "Frame", detail: `${config.seats} seats`, amount: BASE_PRICE[config.seats] },
    { label: "Chaise", detail: hasChaise ? `${config.chaise === "left" ? "Left" : "Right"} side` : "None", amount: hasChaise ? CHAISE_PRICE : 0 },
    { label: "Cloth", detail: `${kind.name}, ${cloth.name}`, amount: kind.perSeat * config.seats },
    { label: "Legs", detail: legs.name, amount: legs.price },
    { label: "Arms", detail: arms.name, amount: arms.price },
    { label: "Scatter cushions", detail: config.scatter === "pair" ? "Pair" : "None", amount: config.scatter === "pair" ? SCATTER_PRICE : 0 },
  ];

  return {
    lines,
    total: lines.reduce((sum, line) => sum + line.amount, 0),
    weeks: kind.weeks,
    width: config.seats * SEAT_WIDTH + arms.width * 2,
    depth: hasChaise ? CHAISE_DEPTH : DEPTH,
  };
}

const POUNDS = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

export function formatPrice(pence: number) {
  return POUNDS.format(pence / 100);
}

export function formatExtra(pence: number) {
  return pence === 0 ? "Included" : `+ ${formatPrice(pence)}`;
}
