// lib/errors.ts
export class ApiError extends Error {
  constructor(
    public status: number,
    public statusText: string,
    public errorMessage?: string,
    public code?: string,
    public details?: Record<string, unknown>
  ) {
    super(errorMessage || statusText);
    this.name = "ApiError";
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

export type Result<T> =
  | { success: true; data: T }
  | { success: false; error: ApiError };
