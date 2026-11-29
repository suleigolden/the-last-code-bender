import { createHash } from 'crypto';
import type { Request } from 'express';

/** Anonymous, salted client fingerprint used only to dedupe install counts. The raw IP is never stored. */
export function clientHash(req: Request): string {
  const ip = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ?? req.ip ?? '';
  const ua = (req.headers['user-agent'] as string | undefined) ?? '';
  return createHash('sha256')
    .update(`${process.env.JWT_SECRET ?? 'tlcb'}:${ip}:${ua}`)
    .digest('hex')
    .slice(0, 32);
}
