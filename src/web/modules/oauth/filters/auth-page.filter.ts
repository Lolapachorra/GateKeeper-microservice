import { type ArgumentsHost, BadRequestException, Catch, type ExceptionFilter, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { OAuthError } from '../../../../domain/oauth/errors/oauth.error.js';
import { sendErrorPage } from '../pages/page-response.js';

@Catch()
export class AuthPageExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (
      exception instanceof BadRequestException ||
      (exception instanceof OAuthError && exception.getStatusCode() < 500)
    ) {
      return sendErrorPage(
        res,
        400,
        'Não foi possível abrir o login',
        'O link usado é inválido. Volte para o aplicativo e tente entrar de novo.',
      );
    }

    Logger.error(exception, 'AuthPage');
    return sendErrorPage(res, 500, 'Algo deu errado', 'Tente de novo em alguns instantes.');
  }
}
