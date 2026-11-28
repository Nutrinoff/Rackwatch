import { fetchJsonAdapter } from './base.js';

function toNumberOrUndefined(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function toStringOrUndefined(value) {
  if (typeof value === 'string' && value.trim() !== '') {
    return value.trim();
  }
  return undefined;
}

function normalizeActiveLeases(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      ip: toStringOrUndefined(item.ip) ?? '',
      mac: toStringOrUndefined(item.mac) ?? '',
      hostname: toStringOrUndefined(item.hostname) ?? '',
      pool: toStringOrUndefined(item.pool) ?? '',
      expiration: toStringOrUndefined(item.expiration) ?? '',
    }));
}

function normalizeStaticLeases(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      name: toStringOrUndefined(item.name) ?? '',
      ip: toStringOrUndefined(item.ip) ?? '',
      mac: toStringOrUndefined(item.mac) ?? '',
      pool: toStringOrUndefined(item.pool),
      inUse: Boolean(item.inUse),
      activeHostname: toStringOrUndefined(item.activeHostname),
      expiration: toStringOrUndefined(item.expiration),
    }));
}

function normalizeEdgeRouterPayload(payload) {
  const src = payload?.data && typeof payload.data === 'object' ? payload.data : payload ?? {};

  const rxMbps =
    toNumberOrUndefined(src.rxMbps) ??
    toNumberOrUndefined(src.rx_mbps) ??
    toNumberOrUndefined(src.wanRxMbps);

  const txMbps =
    toNumberOrUndefined(src.txMbps) ??
    toNumberOrUndefined(src.tx_mbps) ??
    toNumberOrUndefined(src.wanTxMbps);

  const cpuPct =
    toNumberOrUndefined(src.cpuPct) ??
    toNumberOrUndefined(src.cpu_pct) ??
    toNumberOrUndefined(src.cpu);

  const memPct =
    toNumberOrUndefined(src.memPct) ??
    toNumberOrUndefined(src.mem_pct) ??
    toNumberOrUndefined(src.memoryPct);

  const uptime =
    typeof src.uptime === 'string' || typeof src.uptime === 'number'
      ? src.uptime
      : undefined;

  const activeLeases = normalizeActiveLeases(src.activeLeases);

  return {
    rxMbps,
    txMbps,
    cpuPct,
    memPct,
    uptime,
    hostname: toStringOrUndefined(src.hostname),
    lanGateway: toStringOrUndefined(src.lanGateway) ?? '192.168.5.1',
    wanIpv4: toStringOrUndefined(src.wanIpv4),
    wanIf: toStringOrUndefined(src.wanIf),
    swVer: toStringOrUndefined(src.swVer),
    dhcpLeaseCount: toNumberOrUndefined(src.dhcpLeaseCount) ?? activeLeases.length,
    activeLeases,
    staticLeases: normalizeStaticLeases(src.staticLeases),
    routes: Array.isArray(src.routes) ? src.routes : [],
    deviceAlerts: Array.isArray(src.deviceAlerts) ? src.deviceAlerts : [],
    raw: payload,
  };
}

export function fetchAdapterState(targetConfig, fetcher = globalThis.fetch) {
  return fetchJsonAdapter(
    {
      id: targetConfig?.id ?? 'N-GW-01',
      name: targetConfig?.name ?? 'EdgeRouter X',
      endpoint: targetConfig?.endpoint ?? '/api/edgerouter',
    },
    {
      fetcher,
      missingEndpointError: 'Missing EdgeRouter endpoint in config.js',
      proxyErrorFallback: 'EdgeRouter proxy reported an error',
      normalize: normalizeEdgeRouterPayload,
    }
  );
}
