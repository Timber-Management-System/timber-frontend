export interface TraceSearchValidation {
  valid: boolean;
  errorKey?: string;
}

export function validateTraceQuery(query: string): TraceSearchValidation {
  if (!query.trim()) {
    return {
      valid: false,
      errorKey: 'traceability.validation.queryRequired',
    };
  }
  return { valid: true };
}