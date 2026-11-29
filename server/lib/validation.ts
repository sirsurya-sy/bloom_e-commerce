import type { Context } from 'hono';
import { z } from 'zod';
import { jsonError } from './errors.js';

export async function parseJsonBody<T extends z.ZodTypeAny>(
  c: Context,
  schema: T
): Promise<{ ok: true; data: z.infer<T> } | { ok: false; response: Response }> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return {
      ok: false,
      response: jsonError(c, 400, 'INVALID_JSON', 'Request body must be valid JSON'),
    };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: jsonError(
        c,
        422,
        'VALIDATION_ERROR',
        'Invalid request payload',
        z.flattenError(parsed.error)
      ),
    };
  }
  return { ok: true, data: parsed.data };
}

export const localizedTextSchema = z.object({
  id: z.string().trim().min(1).max(2000),
  en: z.string().trim().min(1).max(2000),
});
