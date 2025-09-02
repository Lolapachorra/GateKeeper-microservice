import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { AppError } from '@/domain/shared/errors/app.error';

@Catch()
export class ExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof AppError) {
      const body = exception.toResponseBody();

      if (
        exception.getShouldPrintInConsole() &&
        exception.getStatusCode() === 500
      ) {
        Logger.error(exception);
      } else {
        Logger.error(`${exception.getStatusCode()}: ${exception.message}`);
      }

      return response.status(exception.getStatusCode()).json(body);
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();

      return response
        .status(status)
        .json(
          typeof res === 'string' ? { message: res, statusCode: status } : res,
        );
    }

    Logger.error('Unhandled Exception:', exception);

    return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: 500,
      message: 'Internal server error',
    });
  }
}
