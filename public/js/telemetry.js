import { DASHBOARD_CONFIG } from './config.js';
import { fetchAdapterState as fetchEdgeRouter } from './adapters/edgerouter.js';
import { fetchAdapterState as fetchPihole } from './adapters/pihole.js';

const optionalAdapters = [
  ['procurve', './adapters/procurve.js'],
  ['unraid', './adapters/unraid.js'],
  ['unifi', './adapters/unifi.js'],
  ['heroesvaultBackend', './adapters/heroesvault-backend.js'],
  ['watchtower', './adapters/watchtower.js'],
  ['jellyfin', './adapters/jellyfin.js'],
];

async function runOptionalAdapter(key, modulePath) {
  const cfg = DASHBOARD_CONFIG?.targets?.[key];
  if (!cfg?.endpoint) {
    return {
      id: cfg?.id ?? key,
      name: cfg?.name ?? key,
      ok: false,
      status: 'unconfigured',
      error: null,
      data: null,
    };
  }

  try {
    const mod = await import(modulePath);
    if (typeof mod.fetchAdapterState === 'function') {
      return await mod.fetchAdapterState(cfg);
    }
    return {
      id: cfg.id ?? key,
      name: cfg.name ?? key,
      ok: false,
      status: 'degraded',
      error: 'Adapter missing fetchAdapterState',
      data: null,
    };
  } catch {
    return {
      id: cfg.id ?? key,
      name: cfg.name ?? key,
      ok: false,
      status: 'offline',
      error: 'Endpoint unavailable',
      data: null,
    };
  }
}

export async function collectTelemetry() {
  const targetsCfg = DASHBOARD_CONFIG?.targets ?? {};

  const [edgerouter, pihole, ...rest] = await Promise.all([
    fetchEdgeRouter(targetsCfg.edgerouter),
    fetchPihole(targetsCfg.pihole),
    ...optionalAdapters.map(([key, modPath]) => runOptionalAdapter(key, modPath)),
  ]);

  const targets = {
    edgerouter,
    pihole,
  };

  optionalAdapters.forEach(([key], idx) => {
    targets[key] = rest[idx];
  });

  return {
    syncedAt: new Date().toISOString(),
    targets,
  };
}