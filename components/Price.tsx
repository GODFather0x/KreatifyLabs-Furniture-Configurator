"use client";

import { useRef, useState } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { formatPrice } from "@/lib/catalog";

gsap.registerPlugin(useGSAP);

/** The total counts to its new value so a shopper sees what a choice cost. Screen readers get the final figure once. */
export default function Price({ pence, className }: { pence: number; className?: string }) {
  const shown = useRef<HTMLSpanElement>(null);
  const value = useRef({ pence });
  const [first] = useState(() => formatPrice(pence));

  useGSAP(
    () => {
      const node = shown.current;
      if (!node) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        value.current.pence = pence;
        node.textContent = formatPrice(pence);
        return;
      }
      gsap.to(value.current, {
        pence,
        duration: 0.7,
        ease: "power3.out",
        overwrite: true,
        onUpdate: () => {
          node.textContent = formatPrice(Math.round(value.current.pence / 100) * 100);
        },
      });
    },
    { dependencies: [pence] },
  );

  return (
    <span className={className}>
      <span ref={shown} aria-hidden="true" className="tabular-nums">
        {first}
      </span>
      <span className="sr-only" role="status">
        Total {formatPrice(pence)}
      </span>
    </span>
  );
}
