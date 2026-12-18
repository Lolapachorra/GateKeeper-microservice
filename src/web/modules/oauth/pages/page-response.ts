import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import type { ClientBranding } from '../../../../domain/oauth/value-objects/client-branding.vo.js';
import { renderErrorPage } from './auth-page.view.js';

const CSRF_COOKIE = 'gk_csrf';
const CSRF_TOKEN = /^[A-Za-z0-9_-]{43}$/;

export const newNonce = () => randomBytes(16).toString('base64');

function readCookie(req: Request, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return undefined;
}

export function issueCsrfToken(req: Request, res: Response, secure: boolean): string {
  const existing = readCookie(req, CSRF_COOKIE);
  const token = existing && CSRF_TOKEN.test(existing) ? existing : randomBytes(32).toString('base64url');
  res.cookie(CSRF_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure, path: '/' });
  return token;
}

export function isValidCsrfToken(req: Request, submitted: string): boolean {
  const expected = readCookie(req, CSRF_COOKIE);
  if (!expected || !CSRF_TOKEN.test(expected) || expected.length !== submitted.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(submitted));
}

export function formActionTarget(redirectUri: string): string {
  const url = new URL(redirectUri);
  return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin : url.protocol;
}

type PageSecurity = {
  nonce: string;
  formTargets?: string[];
  branding?: ClientBranding;
};

export function sendPage(res: Response, status: number, html: string, security: PageSecurity) {
  const logoUrl = security.branding?.logoUrl;
  const formAction = security.formTargets ? ["'self'", ...security.formTargets].join(' ') : "'none'";

  res
    .status(status)
    .set({
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': [
        "default-src 'none'",
        `style-src 'nonce-${security.nonce}'`,
        `img-src ${logoUrl ? new URL(logoUrl).origin : "'none'"}`,
        `form-action ${formAction}`,
        "frame-ancestors 'none'",
        "base-uri 'none'",
      ].join('; '),
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    })
    .send(html);
}

export function sendErrorPage(res: Response, status: number, title: string, message: string) {
  const nonce = newNonce();
  sendPage(res, status, renderErrorPage({ title, message, nonce }), { nonce });
}
