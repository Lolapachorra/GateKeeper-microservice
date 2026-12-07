import { type ArgumentsHost, BadRequestException, Catch, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { OAuthError } from '../../../../domain/oauth/errors/oauth.error.js';

const describeError = (exception: BadRequestException): string => {
  const body = exception.getResponse();
  const message = typeof body === 'object' && body !== null && 'message' in body ? body.message : exception.message;
  return Array.isArray(message) ? message.join('; ') : String(message);
};

@Catch(BadRequestException)
export class OAuthValidationFilter implements ExceptionFilter {
  catch(exception: BadRequestException, host: ArgumentsHost) {
    const error = OAuthError.invalidRequest(describeError(exception));
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(error.getStatusCode())
      .set(error.getHeaders())
      .json(error.toResponseBody());
  }
}
