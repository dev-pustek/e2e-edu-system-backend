/**
 * Helper class to create standardized API responses
 */
export class ResponseHelper {
  /**
   * Create a success response
   */
  static success<T>(data: T, message?: string) {
    return {
      success: true,
      message: message || 'Operation completed successfully',
      data,
      meta: {
        timestamp: new Date().toISOString(),
      },
    };
  }

  /**
   * Create a paginated success response
   */
  static paginated<T>(
    data: T[],
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    },
    message?: string,
  ) {
    return {
      success: true,
      message: message || 'Data retrieved successfully',
      data,
      pagination,
      meta: {
        timestamp: new Date().toISOString(),
      },
    };
  }

  /**
   * Create an error response
   */
  static error(
    message: string,
    statusCode: number = 500,
    error?: string,
    errors?: Array<{ field?: string; message: string; code?: string }>,
  ) {
    return {
      success: false,
      message,
      error: error || 'Error',
      statusCode,
      errors,
      meta: {
        timestamp: new Date().toISOString(),
      },
    };
  }
}
