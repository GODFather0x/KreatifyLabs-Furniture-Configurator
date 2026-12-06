import { NextResponse } from "next/server";
import { quote } from "@/lib/catalog";
import { fieldErrors, orderSchema, type OrderResponse } from "@/lib/order";

/**
 * Accepted limit: requests are kept in process memory so the flow runs with no database.
 * A production build would write to the order system and send a confirmation email.
 */
const received: { reference: string; total: number; at: string }[] = [];

function reply(body: OrderResponse, status: number) {
  return NextResponse.json(body, { status });
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return reply({ ok: false, error: { code: "invalid_json", message: "The request body must be JSON." } }, 400);
  }

  const parsed = orderSchema.safeParse(payload);
  if (!parsed.success) {
    return reply(
      { ok: false, error: { code: "validation_failed", message: "Check the highlighted fields.", fields: fieldErrors(parsed.error) } },
      422,
    );
  }

  // The price is worked out here from the build. A total sent by the browser is never read.
  const priced = quote(parsed.data.config);
  const reference = `SL-${String(received.length + 1).padStart(4, "0")}-${parsed.data.config.seats}${parsed.data.config.chaise[0].toUpperCase()}`;
  received.push({ reference, total: priced.total, at: new Date().toISOString() });
  if (received.length > 500) received.shift();

  return reply({ ok: true, reference, total: priced.total, weeks: priced.weeks }, 201);
}
