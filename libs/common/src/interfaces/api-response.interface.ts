/**
 * Standard API response interface for successful responses
 */
export interface ApiResponse<T = any> {
  success: true;
  message: string;
  data: T;
  meta?: {
    timestamp: string;
    path?: string;
    [key: string]: any;
  };
}

/**
 * Standard API response interface for successful responses with pagination
 */
export interface ApiResponseWithPaginate<T = any> {
  success: true;
  message: string;
  data: T;
  pagination: ApiPaginatedResponse;
  meta?: {
    timestamp: string;
    path?: string;
    [key: string]: any;
  };
}

/**
 * Standard API response interface for paginated data
 */
export interface ApiPaginatedResponse<T = any> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * Standard API error response interface
 */
export interface ApiErrorResponse {
  success: false;
  message: string;
  error?: string;
  errors?: Array<{
    field?: string;
    message: string;
    code?: string;
  }>;
  statusCode: number;
  meta?: {
    timestamp: string;
    path?: string;
    [key: string]: any;
  };
}

/**
 * Generic API response type (success or error)
 */
export type ApiResponseType<T = any> = ApiResponse<T> | ApiErrorResponse;
