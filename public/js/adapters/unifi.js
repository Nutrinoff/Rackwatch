import { fetchJsonAdapter } from './base.js';

function normalizeUniFiPayload(raw) {
  const payload = raw && typeof raw === 'object' && 'data' in raw ? raw.data : raw;
  if (!payload || typeof payload !== 'object') return null;

  const accessPoints = Array.isArray(payload.accessPoints) ? payload.accessPoints : [];
  const totalClients = accessPoints.reduce(
    (sum, ap) => sum + (Number(ap?.clients) || 0),
    0
  );

  return {
    ...payload,
    apCount: payload.apCount ?? accessPoints.length,
    onlineApCount:
      payload.onlineApCount ??
      accessPoints.filter((ap) => ap?.state === 'online').length,
    clientCount: payload.clientCount ?? totalClients,
    accessPoints,
  };
}

export function fetchAdapterState(targetConfig, fetcher = globalThis.fetch) {
  return fetchJsonAdapter(targetConfig, {
    fetcher,
    defaultEndpoint: '/api/unifi',
    proxyErrorFallback: 'UniFi unreachable',
    normalize: normalizeUniFiPayload,
  });
}
