import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function jsonError(
  c: Context,
  status: ContentfulStatusCode,
  code: string,
  message: string,
  details?: unknown
) {
  const payload: ApiErrorPayload = {
    error: details !== undefined ? { code, message, details } : { code, message },
  };
  return c.json(payload, status);
}
