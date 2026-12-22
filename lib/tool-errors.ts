import { FatalError, RetryableError, getStepMetadata } from "workflow";
import { ApiRequestError } from "./api";

export interface ToolFailure {
  status: "not_found" | "invalid_request";
  message: string;
}

export function throwStoreError(error: unknown): never {
  const status = error instanceof ApiRequestError ? error.status : undefined;
  const isPermanent =
    status !== undefined &&
    status >= 400 &&
    status < 500 &&
    status !== 408 &&
    status !== 429;

  if (isPermanent) {
    throw new FatalError("The store service rejected this request.");
  }
  throw new RetryableError("The store service is temporarily unavailable.", {
    retryAfter: getStepMetadata().attempt * 1000,
  });
}

export function toToolFailure(error: unknown): ToolFailure {
  if (error instanceof ApiRequestError) {
    if (error.status === 404) {
      return { status: "not_found", message: error.message };
    }
    if (error.status === 400 || error.status === 422) {
      const details = error.details ? ` ${JSON.stringify(error.details)}` : "";
      return { status: "invalid_request", message: error.message + details };
    }
  }
  throwStoreError(error);
}
