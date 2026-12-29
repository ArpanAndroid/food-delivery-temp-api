import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Request, Response } from 'express';
import { map, Observable } from 'rxjs';

export interface ApiResponseEnvelope<T> {
  success: boolean;
  statusCode: number;
  data: T;
  correlationId: string;
  timestamp: string;
}

@Injectable()
export class ResponseEnvelopeInterceptor<T> implements NestInterceptor<T, ApiResponseEnvelope<T>> {
  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<ApiResponseEnvelope<T>> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request & { correlationId?: string }>();
    const res = http.getResponse<Response>();
    const incomingId = req.headers['x-correlation-id'];
    const correlationId = typeof incomingId === 'string' && incomingId.trim() ? incomingId.trim() : randomUUID();
    req.correlationId = correlationId;
    res.setHeader('x-correlation-id', correlationId);

    return next.handle().pipe(
      map((data) => ({
        success: true,
        statusCode: res.statusCode,
        data,
        correlationId,
        timestamp: new Date().toISOString(),
      })),
    );
  }
}
