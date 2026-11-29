import { AsyncLocalStorage } from 'async_hooks';

export interface RequestContextStore {
  correlationId: string;
}

export const asyncRequestContext = new AsyncLocalStorage<RequestContextStore>();

export function getCorrelationId(): string | undefined {
  return asyncRequestContext.getStore()?.correlationId;
}

export function runWithContext<T>(store: RequestContextStore, fn: () => T): T {
  return asyncRequestContext.run(store, fn);
}
