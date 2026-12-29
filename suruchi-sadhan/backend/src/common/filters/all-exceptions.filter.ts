import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request & { correlationId?: string }>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let error = 'InternalServerError';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else if (typeof body === 'object' && body !== null) {
        const b = body as { message?: string | string[]; error?: string };
        message = b.message || exception.message;
        error = b.error || exception.name;
      }
    } else if (typeof exception === 'object' && exception !== null) {
      const err = exception as { code?: number; name?: string; message?: string };
      if (err.code === 11000) {
        status = HttpStatus.CONFLICT;
        error = 'DuplicateKey';
        message = 'A record with this unique value already exists';
      } else if (err.name === 'CastError') {
        status = HttpStatus.BAD_REQUEST;
        error = 'InvalidId';
        message = 'Invalid resource ID format';
      } else if (err.name === 'ValidationError') {
        status = HttpStatus.BAD_REQUEST;
        error = 'ValidationError';
        message = err.message || 'Validation failed';
      } else {
        this.logger.error(err.message || 'Unhandled error', (exception as Error).stack);
      }
    }

    res.status(status).json({
      success: false,
      statusCode: status,
      error,
      message,
      path: req.originalUrl,
      correlationId: req.correlationId || req.headers['x-correlation-id'] || null,
      timestamp: new Date().toISOString(),
    });
  }
}
