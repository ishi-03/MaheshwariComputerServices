// An Error that carries an HTTP status code. Throw it from any controller
// wrapped in asyncHandler and the central error handler will respond with it.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export const httpError = (status, message) => new HttpError(status, message);
