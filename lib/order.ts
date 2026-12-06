import { z } from "zod";
import { configSchema } from "./catalog";

export const orderSchema = z.object({
  config: configSchema,
  name: z.string().trim().min(2, "Enter your name.").max(80, "Keep the name under 80 characters."),
  email: z.email("Enter an email address such as name@example.com.").max(120),
  postcode: z.string().trim().min(3, "Enter a delivery postcode.").max(12, "That postcode looks too long."),
  note: z.string().trim().max(500, "Keep the note under 500 characters.").optional(),
});

export type OrderInput = z.infer<typeof orderSchema>;
export type OrderField = "name" | "email" | "postcode" | "note";

export type OrderResponse =
  | { ok: true; reference: string; total: number; weeks: number }
  | { ok: false; error: { code: string; message: string; fields?: Partial<Record<OrderField, string>> } };

export function fieldErrors(error: z.ZodError): Partial<Record<OrderField, string>> {
  const fields: Partial<Record<OrderField, string>> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if ((key === "name" || key === "email" || key === "postcode" || key === "note") && !fields[key]) {
      fields[key] = issue.message;
    }
  }
  return fields;
}
