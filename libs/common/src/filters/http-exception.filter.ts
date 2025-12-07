import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';
import { ApiErrorResponse } from '../interfaces/api-response.interface';

interface HttpExceptionResponse {
  message: string | string[];
  error?: string;
  statusCode?: number;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : 'Internal server error';

    let message: string;
    let errors: Array<{ field?: string; message: string; code?: string }> | undefined;

    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    } else {
      const httpResponse = exceptionResponse as HttpExceptionResponse;

      // Handle validation errors (array of messages)
      if (Array.isArray(httpResponse.message)) {
        message = 'Validation failed';
        errors = httpResponse.message.map(msg => ({
          message: msg,
        }));
      } else {
        message = httpResponse.message || 'An error occurred';
      }
    }

    // Log the error if it's not an HttpException (e.g. database error)
    if (!(exception instanceof HttpException)) {
      console.error('Unhandled Exception:', exception);
      // Optional: Extract message from Error object if available
      if (exception instanceof Error) {
        message = exception.message; // Be careful exposing internal errors in production
      }
    }

    const errorResponse: ApiErrorResponse = {
      success: false,
      message,
      error:
        exception instanceof HttpException
          ? (exceptionResponse as HttpExceptionResponse).error
          : 'Internal Server Error',
      statusCode: status,
      meta: {
        timestamp: new Date().toISOString(),
        path: request.url,
      },
    };

    // Add errors array if validation errors exist
    if (errors) {
      errorResponse.errors = errors;
    }

    response.status(status).json(errorResponse);
  }
}
