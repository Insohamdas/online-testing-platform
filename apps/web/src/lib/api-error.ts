interface ApiErrorPayload {
  message?: string;
  errors?: string[];
}

/**
 * Extracts a human-readable message from an Axios/API error response,
 * preferring the first validation error over the generic summary message.
 */
export function getApiErrorMessage(err: unknown, fallback: string): string {
  const responseData = (err as { response?: { data?: ApiErrorPayload } })?.response?.data;
  if (responseData?.errors?.length) {
    return responseData.errors[0] ?? fallback;
  }
  if (responseData?.message) {
    return responseData.message;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

