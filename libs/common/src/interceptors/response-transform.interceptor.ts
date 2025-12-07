import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  HttpStatus,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Request, Response } from 'express';
import { ApiResponse, ApiPaginatedResponse } from '../interfaces/api-response.interface';

/**
 * Interceptor to transform all successful responses into a standard format
 */
@Injectable()
export class ResponseTransformInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiResponse<T>> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return next.handle().pipe(
      map(data => {
        // If response is already in standard format, return as is
        if (data && typeof data === 'object' && 'success' in data) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          return data;
        }

        // Check if data has pagination metadata
        if (data && typeof data === 'object' && 'data' in data && 'meta' in data) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          const paginatedData = data;
          const paginatedResponse: ApiPaginatedResponse<any> = {
            success: true,
            message: 'Data retrieved successfully',
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
            data: paginatedData.data,
            pagination: {
              // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
              page: paginatedData.meta.page,
              // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
              limit: paginatedData.meta.limit,
              // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
              total: paginatedData.meta.total,
              // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
              totalPages: paginatedData.meta.totalPages,
            },
            meta: {
              timestamp: new Date().toISOString(),
              path: request.url,
            },
          };
          // eslint-disable-next-line @typescript-eslint/no-unsafe-return
          return paginatedResponse as any;
        }

        // Standard success response

        const standardResponse: ApiResponse<T> = {
          success: true,
          message: this.getSuccessMessage(request.method, response.statusCode),
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          data,
          meta: {
            timestamp: new Date().toISOString(),
            path: request.url,
          },
        };

        return standardResponse;
      }),
    );
  }

  private getSuccessMessage(method: string, statusCode: number): string {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-enum-comparison
    if (statusCode === HttpStatus.CREATED) {
      return 'Resource created successfully';
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-enum-comparison
    if (statusCode === HttpStatus.NO_CONTENT) {
      return 'Resource deleted successfully';
    }
    if (method === 'GET') {
      return 'Data retrieved successfully';
    }
    if (method === 'POST') {
      return 'Operation completed successfully';
    }
    if (method === 'PATCH' || method === 'PUT') {
      return 'Resource updated successfully';
    }
    if (method === 'DELETE') {
      return 'Resource deleted successfully';
    }
    return 'Operation completed successfully';
  }
}
