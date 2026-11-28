import { fetchJsonAdapter } from './base.js';

export function fetchAdapterState(targetConfig, fetcher = globalThis.fetch) {
  return fetchJsonAdapter(targetConfig, {
    fetcher,
    checkProviderOk: false,
  });
}
