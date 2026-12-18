import type { ClientBranding } from '../../../../domain/oauth/value-objects/client-branding.vo.js';
import { Password } from '../../../../domain/user/value-objects/password.vo.js';
import { escapeHtml as e, readableTextColor } from './html.js';

export type AuthPageMode = 'login' | 'register';

export type OAuthPageParams = Record<string, string | undefined>;

export type AuthPageView = {
  mode: AuthPageMode;
  clientName: string;
  branding: ClientBranding;
  params: OAuthPageParams;
  csrfToken: string;
  nonce: string;
  error?: string;
  values?: { name?: string; email?: string };
};

export const definedParams = (params: OAuthPageParams): Record<string, string> =>
  Object.fromEntries(Object.entries(params).filter((entry): entry is [string, string] => entry[1] !== undefined));

const themeOverrides = (branding: ClientBranding | null): string => {
  const primary = branding?.primaryColor;
  const background = branding?.backgroundColor;
  const vars = [
    primary ? `--primary:${e(primary)};--on-primary:${readableTextColor(primary)}` : '',
    background ? `--bg:${e(background)}` : '',
  ].filter(Boolean);
  return vars.length > 0 ? `\n:root{${vars.join(';')}}` : '';
};

const layout = (title: string, nonce: string, branding: ClientBranding | null, body: string) => {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${e(title)}</title>
<style nonce="${e(nonce)}">
:root{--primary:#111827;--on-primary:#ffffff;--bg:#f3f4f6}${themeOverrides(branding)}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:var(--bg);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#111827}
main{width:100%;max-width:400px;background:#fff;border-radius:20px;padding:32px 24px;box-shadow:0 10px 30px rgba(0,0,0,.08)}
.logo{display:block;max-height:64px;max-width:160px;margin:0 auto 16px}
h1{font-size:22px;text-align:center;margin:0 0 4px}
.subtitle{text-align:center;color:#6b7280;margin:0 0 24px;font-size:14px}
label{display:block;font-size:14px;font-weight:600;margin:16px 0 6px;color:#374151}
input{width:100%;padding:12px 14px;font-size:16px;border:1px solid #d1d5db;border-radius:12px;background:#fff;color:inherit}
input:focus{outline:2px solid var(--primary);outline-offset:1px;border-color:transparent}
button{width:100%;margin-top:24px;padding:14px;font-size:16px;font-weight:700;border:0;border-radius:12px;background:var(--primary);color:var(--on-primary);cursor:pointer}
.error{background:#fee2e2;color:#991b1b;padding:12px 14px;border-radius:12px;font-size:14px;margin:0 0 8px}
.hint{font-size:12px;color:#6b7280;margin:6px 0 0}
.switch{text-align:center;margin:20px 0 0;font-size:14px;color:#6b7280}
.switch a{color:var(--primary);font-weight:600;text-decoration:none}
</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>`;
};

const field = (attrs: {
  label: string;
  name: string;
  type: string;
  autocomplete: string;
  value?: string;
  maxlength: number;
  minlength?: number;
  hint?: string;
}) => {
  const id = `field-${attrs.name}`;
  const extra = [
    attrs.value ? `value="${e(attrs.value)}"` : '',
    attrs.minlength ? `minlength="${attrs.minlength}"` : '',
    attrs.type === 'email' ? 'autocapitalize="none" spellcheck="false" inputmode="email"' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return `<label for="${id}">${e(attrs.label)}</label>
<input id="${id}" name="${attrs.name}" type="${attrs.type}" autocomplete="${attrs.autocomplete}" maxlength="${attrs.maxlength}" required ${extra}>${
    attrs.hint ? `\n<p class="hint">${e(attrs.hint)}</p>` : ''
  }`;
};

export function renderAuthPage(view: AuthPageView): string {
  const isLogin = view.mode === 'login';
  const params = definedParams(view.params);
  const query = new URLSearchParams(params).toString();
  const hidden = Object.entries(params)
    .map(([name, value]) => `<input type="hidden" name="${e(name)}" value="${e(value)}">`)
    .join('\n');

  const fields = isLogin
    ? [
        field({
          label: 'E-mail',
          name: 'email',
          type: 'email',
          autocomplete: 'username',
          value: view.values?.email,
          maxlength: 255,
        }),
        field({
          label: 'Senha',
          name: 'password',
          type: 'password',
          autocomplete: 'current-password',
          maxlength: Password.MAX_LENGTH,
        }),
      ]
    : [
        field({
          label: 'Nome',
          name: 'name',
          type: 'text',
          autocomplete: 'name',
          value: view.values?.name,
          maxlength: 255,
        }),
        field({
          label: 'E-mail',
          name: 'email',
          type: 'email',
          autocomplete: 'username',
          value: view.values?.email,
          maxlength: 255,
        }),
        field({
          label: 'Senha',
          name: 'password',
          type: 'password',
          autocomplete: 'new-password',
          maxlength: Password.MAX_LENGTH,
          minlength: Password.MIN_LENGTH,
          hint: `Pelo menos ${Password.MIN_LENGTH} caracteres.`,
        }),
        field({
          label: 'Confirmar senha',
          name: 'password_confirmation',
          type: 'password',
          autocomplete: 'new-password',
          maxlength: Password.MAX_LENGTH,
          minlength: Password.MIN_LENGTH,
        }),
      ];

  const logo = view.branding.logoUrl
    ? `<img class="logo" src="${e(view.branding.logoUrl)}" alt="${e(view.clientName)}">`
    : '';
  const title = isLogin ? 'Entrar' : 'Criar conta';

  const body = `${logo}
<h1>${title}</h1>
<p class="subtitle">${isLogin ? 'para continuar em' : 'para usar o'} ${e(view.clientName)}</p>
${view.error ? `<p class="error" role="alert">${e(view.error)}</p>` : ''}
<form method="post" action="${isLogin ? 'login' : 'register'}" novalidate>
${hidden}
<input type="hidden" name="csrf_token" value="${e(view.csrfToken)}">
${fields.join('\n')}
<button type="submit">${title}</button>
</form>
<p class="switch">${
    isLogin
      ? `Não tem conta? <a href="register?${e(query)}">Criar conta</a>`
      : `Já tem conta? <a href="authorize?${e(query)}">Entrar</a>`
  }</p>`;

  return layout(`${title} · ${view.clientName}`, view.nonce, view.branding, body);
}

export function renderErrorPage(view: { title: string; message: string; nonce: string }): string {
  return layout(
    view.title,
    view.nonce,
    null,
    `<h1>${e(view.title)}</h1>
<p class="subtitle">${e(view.message)}</p>`,
  );
}
