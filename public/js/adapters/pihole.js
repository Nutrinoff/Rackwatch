import { fetchJsonAdapter } from './base.js';

export function fetchAdapterState(targetConfig, fetcher = globalThis.fetch) {
  return fetchJsonAdapter(
    {
      id: targetConfig?.id ?? 'N-DNS-01',
      name: targetConfig?.name ?? 'Pi-hole',
      endpoint: targetConfig?.endpoint ?? '/api/pihole',
    },
    {
      fetcher,
      missingEndpointError: 'Missing Pi-hole endpoint in config.js',
      proxyErrorFallback: 'Pi-hole proxy reported an error',
      normalize: (raw) => (raw && typeof raw === 'object' && 'data' in raw ? raw.data : raw),
    }
  );
}
