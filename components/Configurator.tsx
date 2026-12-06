"use client";

import { useState, type CSSProperties } from "react";
import {
  ARMS,
  ARM_OPTIONS,
  CHAISES,
  CHAISE_PRICE,
  CLOTHS,
  CLOTH_KINDS,
  LEGS,
  LEG_OPTIONS,
  BASE_PRICE,
  SCATTERS,
  SCATTER_PRICE,
  SEATS,
  findCloth,
  formatExtra,
  formatPrice,
  quote,
  type ClothKind,
  type Config,
} from "@/lib/catalog";
import { useConfig } from "@/lib/useConfig";
import OrderDialog from "./OrderDialog";
import Price from "./Price";
import Stage from "./Stage";

const CHAISE_LABEL = { none: "No chaise", left: "Chaise left", right: "Chaise right" } as const;
const KINDS = Object.keys(CLOTH_KINDS) as ClothKind[];

function Option<Value extends string | number>(props: {
  group: string;
  value: Value;
  current: Value;
  onPick: (value: Value) => void;
  title: string;
  detail: string;
  swatch?: string;
}) {
  return (
    <label className="option">
      <input type="radio" name={props.group} className="sr-only" checked={props.current === props.value} onChange={() => props.onPick(props.value)} />
      <span className="option-face">
        {props.swatch && <span className="dot" style={{ background: props.swatch }} />}
        <span className="font-medium">{props.title}</span>
        <span className="option-detail">{props.detail}</span>
      </span>
    </label>
  );
}

export default function Configurator() {
  const [config, update] = useConfig();
  const [ordering, setOrdering] = useState(false);
  const [copied, setCopied] = useState(false);
  const priced = quote(config);
  const cloth = findCloth(config.cloth);
  const kind = CLOTH_KINDS[cloth.kind];
  const set = <Key extends keyof Config>(key: Key) => (value: Config[Key]) => update({ [key]: value } as Partial<Config>);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      window.prompt("Copy this link to your build", window.location.href);
    }
  };

  return (
    <section id="build" className="build" aria-label="Build your Sill sofa">
      <Stage config={config} onChange={update} />

      <div className="panel">
        <div className="panel-body">
          <h1 className="display text-[2.6rem] leading-[1.02] sm:text-6xl">The Sill sofa</h1>
          <p className="mt-4 max-w-[36ch] text-lg text-[var(--muted)]">
            Made to order in the size, cloth and legs you choose. Turn it, measure it, see the price as you go.
          </p>

          <fieldset className="group">
            <legend>Size</legend>
            <div className="options cols-3">
              {SEATS.map((seats) => (
                <Option key={seats} group="seats" value={seats} current={config.seats} onPick={set("seats")} title={`${seats} seats`} detail={formatPrice(BASE_PRICE[seats])} />
              ))}
            </div>
          </fieldset>

          <fieldset className="group">
            <legend>Chaise</legend>
            <div className="options cols-3">
              {CHAISES.map((chaise) => (
                <Option key={chaise} group="chaise" value={chaise} current={config.chaise} onPick={set("chaise")} title={CHAISE_LABEL[chaise]} detail={formatExtra(chaise === "none" ? 0 : CHAISE_PRICE)} />
              ))}
            </div>
          </fieldset>

          <fieldset className="group">
            <legend>Cloth</legend>
            <p className="group-now">
              {kind.name}, {cloth.name}. {kind.note}
            </p>
            {KINDS.map((id) => (
              <div key={id} className="cloth-row">
                <p>
                  <span className="font-medium">{CLOTH_KINDS[id].name}</span>
                  <span className="option-detail">{CLOTH_KINDS[id].perSeat === 0 ? "Included" : `+ ${formatPrice(CLOTH_KINDS[id].perSeat)} a seat`}</span>
                </p>
                <div className="flex gap-1">
                  {CLOTHS.filter((item) => item.kind === id).map((item) => (
                    <label key={item.id} className="chip" title={item.name}>
                      <input type="radio" name="cloth" className="sr-only" checked={config.cloth === item.id} onChange={() => update({ cloth: item.id })} />
                      <span className="chip-face" style={{ "--cloth": item.hex } as CSSProperties} />
                      <span className="sr-only">
                        {CLOTH_KINDS[id].name}, {item.name}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>

          <fieldset className="group">
            <legend>Legs</legend>
            <div className="options cols-3">
              {LEGS.map((legs) => (
                <Option key={legs} group="legs" value={legs} current={config.legs} onPick={set("legs")} title={LEG_OPTIONS[legs].name} detail={formatExtra(LEG_OPTIONS[legs].price)} swatch={LEG_OPTIONS[legs].hex} />
              ))}
            </div>
          </fieldset>

          <fieldset className="group">
            <legend>Arms</legend>
            <div className="options cols-2">
              {ARMS.map((arms) => (
                <Option key={arms} group="arms" value={arms} current={config.arms} onPick={set("arms")} title={ARM_OPTIONS[arms].name} detail={`${ARM_OPTIONS[arms].width} cm, ${formatExtra(ARM_OPTIONS[arms].price).toLowerCase()}`} />
              ))}
            </div>
          </fieldset>

          <fieldset className="group">
            <legend>Scatter cushions</legend>
            <div className="options cols-2">
              {SCATTERS.map((scatter) => (
                <Option key={scatter} group="scatter" value={scatter} current={config.scatter} onPick={set("scatter")} title={scatter === "pair" ? "A pair" : "None"} detail={scatter === "pair" ? `Contrast cloth, ${formatExtra(SCATTER_PRICE).toLowerCase()}` : "Included"} />
              ))}
            </div>
          </fieldset>

          <dl className="facts">
            <div>
              <dt>Overall size</dt>
              <dd>
                {priced.width} cm wide, {priced.depth} cm deep
              </dd>
            </div>
            <div>
              <dt>Made in</dt>
              <dd>About {priced.weeks} weeks</dd>
            </div>
          </dl>
          <button type="button" className="link-button" onClick={copyLink}>
            {copied ? "Link copied" : "Copy a link to this build"}
          </button>
        </div>

        <div className="buybar">
          <div>
            <Price pence={priced.total} className="display block text-[2rem] leading-none" />
            <p className="mt-1 text-sm text-[var(--muted)]">Ready in about {priced.weeks} weeks</p>
          </div>
          <button type="button" className="primary" onClick={() => setOrdering(true)}>
            Reserve this build
          </button>
        </div>
      </div>

      {ordering && <OrderDialog config={config} onClose={() => setOrdering(false)} />}
    </section>
  );
}
