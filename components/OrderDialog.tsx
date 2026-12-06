"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatPrice, quote, type Config } from "@/lib/catalog";
import { fieldErrors, orderSchema, type OrderField, type OrderResponse } from "@/lib/order";

type Phase =
  | { status: "editing"; message?: string }
  | { status: "sending" }
  | { status: "sent"; reference: string; total: number; weeks: number };

const FIELDS: { name: OrderField; label: string; type: string; autoComplete: string; hint?: string }[] = [
  { name: "name", label: "Full name", type: "text", autoComplete: "name" },
  { name: "email", label: "Email", type: "email", autoComplete: "email", hint: "We send the order summary here." },
  { name: "postcode", label: "Delivery postcode", type: "text", autoComplete: "postal-code" },
];

export default function OrderDialog({ config, onClose }: { config: Config; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [phase, setPhase] = useState<Phase>({ status: "editing" });
  const [errors, setErrors] = useState<Partial<Record<OrderField, string>>>({});
  const priced = quote(config);

  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const parsed = orderSchema.safeParse({
      config,
      name: data.get("name"),
      email: data.get("email"),
      postcode: data.get("postcode"),
      note: data.get("note") || undefined,
    });
    if (!parsed.success) {
      const found = fieldErrors(parsed.error);
      setErrors(found);
      const first = FIELDS.find((field) => found[field.name]);
      (event.currentTarget.elements.namedItem(first?.name ?? "note") as HTMLElement | null)?.focus();
      return;
    }

    setErrors({});
    setPhase({ status: "sending" });
    try {
      const response = await fetch("/api/quotes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed.data),
        signal: AbortSignal.timeout(10000),
      });
      const body = (await response.json()) as OrderResponse;
      if (body.ok) {
        setPhase({ status: "sent", reference: body.reference, total: body.total, weeks: body.weeks });
        return;
      }
      setErrors(body.error.fields ?? {});
      setPhase({ status: "editing", message: body.error.message });
    } catch {
      setPhase({ status: "editing", message: "The request did not go through. Check your connection and send it again." });
    }
  };

  return (
    <dialog ref={dialog} className="order" aria-labelledby="order-title" onClose={onClose}>
      {phase.status === "sent" ? (
        <div className="p-6 sm:p-8">
          <h2 id="order-title" className="display text-4xl">
            Your build is reserved
          </h2>
          <p className="mt-4 text-[var(--muted)]">
            Reference <strong className="text-[var(--ink)]">{phase.reference}</strong>. The workshop confirmed {formatPrice(phase.total)} and about {phase.weeks} weeks to make it. Nothing has been charged.
          </p>
          <button type="button" className="primary mt-8" onClick={() => dialog.current?.close()}>
            Back to the sofa
          </button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="p-6 sm:p-8">
          <h2 id="order-title" className="display text-4xl">
            Reserve this build
          </h2>
          <ul className="mt-5 divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {priced.lines.map((line) => (
              <li key={line.label} className="flex justify-between gap-4 py-2.5">
                <span>
                  {line.label} <span className="text-[var(--muted)]">{line.detail}</span>
                </span>
                <span className="tabular-nums">{line.amount === 0 ? "Included" : formatPrice(line.amount)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-4 py-3 font-medium">
              <span>Total, made in about {priced.weeks} weeks</span>
              <span className="tabular-nums">{formatPrice(priced.total)}</span>
            </li>
          </ul>

          <div className="mt-6 grid gap-4">
            {FIELDS.map((field) => (
              <div key={field.name}>
                <label htmlFor={`order-${field.name}`} className="font-medium">
                  {field.label}
                </label>
                <input
                  id={`order-${field.name}`}
                  name={field.name}
                  type={field.type}
                  autoComplete={field.autoComplete}
                  className="field"
                  aria-invalid={Boolean(errors[field.name])}
                  aria-describedby={errors[field.name] ? `order-${field.name}-error` : field.hint ? `order-${field.name}-hint` : undefined}
                />
                {errors[field.name] ? (
                  <p id={`order-${field.name}-error`} className="field-error">
                    {errors[field.name]}
                  </p>
                ) : (
                  field.hint && (
                    <p id={`order-${field.name}-hint`} className="mt-1 text-sm text-[var(--muted)]">
                      {field.hint}
                    </p>
                  )
                )}
              </div>
            ))}
            <div>
              <label htmlFor="order-note" className="font-medium">
                Note for the workshop <span className="font-normal text-[var(--muted)]">(optional)</span>
              </label>
              <textarea id="order-note" name="note" rows={3} className="field" aria-invalid={Boolean(errors.note)} aria-describedby={errors.note ? "order-note-error" : undefined} />
              {errors.note && (
                <p id="order-note-error" className="field-error">
                  {errors.note}
                </p>
              )}
            </div>
          </div>

          {phase.status === "editing" && phase.message && (
            <p role="alert" className="field-error mt-4">
              {phase.message}
            </p>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button type="submit" className="primary" disabled={phase.status === "sending"}>
              {phase.status === "sending" ? "Sending" : "Send to the workshop"}
            </button>
            <button type="button" className="quiet" onClick={() => dialog.current?.close()}>
              Keep editing
            </button>
          </div>
          <p className="mt-4 text-sm text-[var(--muted)]">No payment is taken at this step.</p>
        </form>
      )}
    </dialog>
  );
}
