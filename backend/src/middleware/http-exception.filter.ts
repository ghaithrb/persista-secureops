import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { errorView } from '../views/api-response.view';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const response = context.getResponse<Response>();
    const status = exception instanceof HttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.url} failed`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    const exceptionResponse = exception instanceof HttpException
      ? exception.getResponse()
      : null;
    const message = status >= HttpStatus.INTERNAL_SERVER_ERROR
      ? 'Internal server error'
      : typeof exceptionResponse === 'object' && exceptionResponse !== null &&
        'message' in exceptionResponse
        ? exceptionResponse.message
        : typeof exceptionResponse === 'string'
          ? exceptionResponse
          : 'Request failed';
    const formattedMessage = typeof message === 'string' ||
      (typeof message === 'object' && message !== null)
      ? message
      : 'Request failed';

    response.status(status).json(errorView(formattedMessage, request.url));
  }
}
