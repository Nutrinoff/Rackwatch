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

  const hostname = toStringOrUndefined(src.hostname);
  const lanGateway = toStringOrUndefined(src.lanGateway) ?? '192.168.5.1';
  const wanIpv4 = toStringOrUndefined(src.wanIpv4);
  const wanIf = toStringOrUndefined(src.wanIf);
  const swVer = toStringOrUndefined(src.swVer);
  const activeLeases = normalizeActiveLeases(src.activeLeases);
  const staticLeases = normalizeStaticLeases(src.staticLeases);
  const dhcpLeaseCount =
    toNumberOrUndefined(src.dhcpLeaseCount) ?? activeLeases.length;
  const routes = Array.isArray(src.routes) ? src.routes : [];

  return {
    rxMbps,
    txMbps,
    cpuPct,
    memPct,
    uptime,
    hostname,
    lanGateway,
    wanIpv4,
    wanIf,
    swVer,
    dhcpLeaseCount,
    activeLeases,
    staticLeases,
    routes,
    raw: payload,
  };
}

export async function fetchAdapterState(targetConfig, fetcher = globalThis.fetch) {
  const id = targetConfig?.id ?? 'N-GW-01';
  const name = targetConfig?.name ?? 'EdgeRouter X';
  const endpoint = targetConfig?.endpoint ?? '/api/edgerouter';

  if (!endpoint) {
    return {
      id,
      name,
      ok: false,
      status: 'unconfigured',
      error: 'Missing EdgeRouter endpoint in config.js',
      data: null,
    };
  }

  try {
    const res = await fetcher(endpoint, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const errBody = await res.json();
        if (errBody?.error) detail = `${detail} (${errBody.error})`;
      } catch {
        // Ignore non-JSON error body
      }

      return {
        id,
        name,
        ok: false,
        status: 'degraded',
        error: detail,
        data: null,
      };
    }

    const raw = await res.json();

    if (raw && raw.ok === false) {
      return {
        id,
        name,
        ok: false,
        status: 'degraded',
        error: raw.error || 'EdgeRouter proxy reported an error',
        data: normalizeEdgeRouterPayload(raw),
      };
    }

    return {
      id,
      name,
      ok: true,
      status: 'online',
      error: null,
      data: normalizeEdgeRouterPayload(raw),
    };
  } catch (err) {
    return {
      id,
      name,
      ok: false,
      status: 'offline',
      error: err instanceof Error ? err.message : 'Network error',
      data: null,
    };
  }
}