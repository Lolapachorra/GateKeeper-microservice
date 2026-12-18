import { Body, Controller, Get, Inject, Post, Query, Req, Res, UseFilters } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { OAUTH_DI } from '../../../../application/oauth/di-tokens.js';
import type { OAuthConfig } from '../../../../application/oauth/oauth.config.js';
import { AuthorizeUseCase } from '../../../../application/oauth/use-cases/authorize.usecase.js';
import { ResolveLoginClientUseCase } from '../../../../application/oauth/use-cases/resolve-login-client.usecase.js';
import { RegisterUserUseCase } from '../../../../application/user/register-user.usecase.js';
import type { OAuthClient } from '../../../../domain/oauth/entities/oauth-client.entity.js';
import { OAuthError } from '../../../../domain/oauth/errors/oauth.error.js';
import { AppError } from '../../../../domain/shared/errors/app.error.js';
import { UserErrorCode } from '../../../../domain/user/errors/user.error-codes.js';
import { Password } from '../../../../domain/user/value-objects/password.vo.js';
import { AuthorizeParamsDto, LoginFormDto, RegisterFormDto } from '../dto/index.js';
import { AuthPageExceptionFilter } from '../filters/auth-page.filter.js';
import { type AuthPageMode, definedParams, renderAuthPage } from '../pages/auth-page.view.js';
import { formActionTarget, issueCsrfToken, isValidCsrfToken, newNonce, sendPage } from '../pages/page-response.js';

const SESSION_EXPIRED = 'Sua sessão expirou. Tente de novo.';
const WRONG_CREDENTIALS = 'E-mail ou senha incorretos.';

const REGISTRATION_MESSAGES = new Map<string, string>([
  [UserErrorCode.EMAIL_ALREADY_REGISTERED.toString(), 'Este e-mail já está cadastrado.'],
  [UserErrorCode.INVALID_EMAIL.toString(), 'Informe um e-mail válido.'],
  [UserErrorCode.EMAIL_TOO_LONG.toString(), 'Informe um e-mail válido.'],
  [UserErrorCode.NAME_REQUIRED.toString(), 'Informe seu nome.'],
  [UserErrorCode.NAME_TOO_LONG.toString(), 'O nome é muito longo.'],
  [UserErrorCode.PASSWORD_TOO_SHORT.toString(), `A senha precisa ter pelo menos ${Password.MIN_LENGTH} caracteres.`],
  [UserErrorCode.PASSWORD_TOO_LONG.toString(), `A senha pode ter no máximo ${Password.MAX_LENGTH} caracteres.`],
]);

type PageState = {
  mode: AuthPageMode;
  client: OAuthClient;
  params: AuthorizeParamsDto;
  error?: string;
  values?: { name?: string; email?: string };
};

@ApiExcludeController()
@Controller('oauth')
@UseFilters(AuthPageExceptionFilter)
export class AuthPageController {
  constructor(
    private readonly resolveClient: ResolveLoginClientUseCase,
    private readonly authorizeUseCase: AuthorizeUseCase,
    private readonly registerUser: RegisterUserUseCase,
    @Inject(OAUTH_DI.Config) private readonly config: OAuthConfig,
  ) {}

  @Get('authorize')
  async loginPage(@Query() params: AuthorizeParamsDto, @Req() req: Request, @Res() res: Response) {
    const client = await this.resolveClient.execute(params.client_id, params.redirect_uri);
    this.render(req, res, 200, { mode: 'login', client, params });
  }

  @Get('register')
  async registerPage(@Query() params: AuthorizeParamsDto, @Req() req: Request, @Res() res: Response) {
    const client = await this.resolveClient.execute(params.client_id, params.redirect_uri);
    this.render(req, res, 200, { mode: 'register', client, params });
  }

  @Post('login')
  async login(@Body() body: LoginFormDto, @Req() req: Request, @Res() res: Response) {
    const { email, password, csrf_token, ...params } = body;
    const client = await this.resolveClient.execute(params.client_id, params.redirect_uri);
    const retry = (status: number, error: string) =>
      this.render(req, res, status, { mode: 'login', client, params, error, values: { email } });

    if (!isValidCsrfToken(req, csrf_token)) return retry(403, SESSION_EXPIRED);

    await this.authorizeAndRedirect(req, res, { email, password, params }, () => retry(401, WRONG_CREDENTIALS));
  }

  @Post('register')
  async register(@Body() body: RegisterFormDto, @Req() req: Request, @Res() res: Response) {
    const { name, email, password, password_confirmation, csrf_token, ...params } = body;
    const client = await this.resolveClient.execute(params.client_id, params.redirect_uri);
    const retry = (status: number, error: string) =>
      this.render(req, res, status, { mode: 'register', client, params, error, values: { name, email } });

    if (!isValidCsrfToken(req, csrf_token)) return retry(403, SESSION_EXPIRED);
    if (password !== password_confirmation) return retry(400, 'As senhas não conferem.');

    try {
      await this.registerUser.execute({ name, email, password });
    } catch (error) {
      const message = error instanceof AppError && REGISTRATION_MESSAGES.get(String(error.getErrorCode()));
      if (message) return retry((error as AppError).getStatusCode(), message);
      throw error;
    }

    await this.authorizeAndRedirect(req, res, { email, password, params }, () =>
      this.render(req, res, 401, {
        mode: 'login',
        client,
        params,
        error: 'Conta criada, mas não foi possível entrar. Tente entrar de novo.',
        values: { email },
      }),
    );
  }

  private async authorizeAndRedirect(
    req: Request,
    res: Response,
    input: { email: string; password: string; params: AuthorizeParamsDto },
    onDenied: () => void,
  ) {
    try {
      const { redirectTo } = await this.authorizeUseCase.execute({
        email: input.email,
        password: input.password,
        request: { headers: req.headers, params: definedParams({ ...input.params }) },
      });
      res.redirect(303, redirectTo);
    } catch (error) {
      if (error instanceof OAuthError && error.code === 'access_denied') return onDenied();
      if (error instanceof OAuthError && error.redirectTo) return res.redirect(303, error.redirectTo);
      throw error;
    }
  }

  private render(req: Request, res: Response, status: number, state: PageState) {
    const nonce = newNonce();
    const csrfToken = issueCsrfToken(req, res, this.config.issuer.startsWith('https://'));
    const html = renderAuthPage({
      mode: state.mode,
      clientName: state.client.name,
      branding: state.client.branding,
      params: { ...state.params },
      csrfToken,
      nonce,
      error: state.error,
      values: state.values,
    });

    sendPage(res, status, html, {
      nonce,
      branding: state.client.branding,
      formTargets: [formActionTarget(state.params.redirect_uri)],
    });
  }
}
