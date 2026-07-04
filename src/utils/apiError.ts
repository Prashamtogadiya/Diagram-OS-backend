/**
 * Operational error type carrying an HTTP status code.
 * Thrown from services, translated to a response by the error middleware.
 */
export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly isOperational = true;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = 'Bad request'): ApiError {
    return new ApiError(400, message);
  }
  static unauthorized(message = 'Unauthorized'): ApiError {
    return new ApiError(401, message);
  }
  static forbidden(message = 'Forbidden'): ApiError {
    return new ApiError(403, message);
  }
  static notFound(message = 'Resource not found'): ApiError {
    return new ApiError(404, message);
  }
  static conflict(message = 'Conflict'): ApiError {
    return new ApiError(409, message);
  }
  static unavailable(message = 'Service unavailable'): ApiError {
    return new ApiError(503, message);
  }
}
