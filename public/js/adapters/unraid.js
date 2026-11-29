import { fetchJsonAdapter } from './base.js';

function toFiniteNumber(val) {
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val.trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function formatBytes(bytes) {
  const num = toFiniteNumber(bytes);
  if (num === null || num < 0) return null;
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let value = num;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value.toFixed(value >= 10 || idx === 0 ? 1 : 2)} ${units[idx]}`;
}

function normalizeUnraidPayload(raw) {
  const src = raw?.data ?? raw;
  if (!src || typeof src !== 'object') return null;

  const arrayUsedBytes = toFiniteNumber(src.arrayUsedBytes ?? src.array?.usedBytes);
  const arrayTotalBytes = toFiniteNumber(src.arrayTotalBytes ?? src.array?.totalBytes);
  const arrayFreeBytes =
    toFiniteNumber(src.arrayFreeBytes) ??
    (arrayUsedBytes !== null && arrayTotalBytes !== null
      ? Math.max(0, arrayTotalBytes - arrayUsedBytes)
      : toFiniteNumber(src.array?.freeBytes));

  const explicitPct = toFiniteNumber(src.arrayUsedPct);
  const arrayUsedPct =
    explicitPct !== null
      ? explicitPct
      : arrayUsedBytes !== null && arrayTotalBytes !== null && arrayTotalBytes > 0
        ? (arrayUsedBytes / arrayTotalBytes) * 100
        : null;

  const cpuLoadRaw = src.cpuLoad ?? src.cpu?.loadPct ?? src.cpu?.load;
  const cpuLoadNum = toFiniteNumber(cpuLoadRaw);
  const cpuLoad =
    cpuLoadNum !== null
      ? `${Math.round(cpuLoadNum)}%`
      : typeof cpuLoadRaw === 'string' && cpuLoadRaw.trim()
        ? cpuLoadRaw.trim()
        : null;

  const ramUsedRaw =
    src.ramUsed ??
    src.ram?.usedFormatted ??
    formatBytes(src.ram?.usedBytes);

  const ramPctNum = toFiniteNumber(src.ram?.usedPct);
  const ramPctRaw =
    src.ramPct ??
    (ramPctNum !== null ? `${Math.round(ramPctNum)}%` : null);

  return {
    status: src.status,
    hostname: src.hostname ?? src.system?.hostname ?? null,
    version: src.version ?? src.system?.version ?? null,
    uptime: src.uptime ?? src.system?.uptime ?? null,
    arrayUsedFormatted:
      src.arrayUsedFormatted ?? src.array?.usedFormatted ?? formatBytes(arrayUsedBytes),
    arrayTotalFormatted:
      src.arrayTotalFormatted ?? src.array?.totalFormatted ?? formatBytes(arrayTotalBytes),
    arrayFreeFormatted:
      src.arrayFreeFormatted ?? src.array?.freeFormatted ?? formatBytes(arrayFreeBytes),
    arrayUsedPct,
    cacheSummary:
      src.cacheSummary ??
      (src.cache?.usedFormatted && src.cache?.totalFormatted
        ? `${src.cache.usedFormatted} / ${src.cache.totalFormatted}`
        : null),
    cpuLoad,
    cpuMeta: src.cpuMeta ?? null,
    ramUsed: ramUsedRaw,
    ramPct: ramPctRaw,
    containersVal: src.containersVal ?? null,
    containersMeta: src.containersMeta ?? null,
    loadAvgVal: src.loadAvgVal ?? null,
    loadAvgMeta: src.loadAvgMeta ?? null,
    rootfsPct: src.rootfsPct ?? null,
    rootfsMeta: src.rootfsMeta ?? null,
    swapVal: src.swapVal ?? null,
    swapMeta: src.swapMeta ?? null,
  };
}

export async function fetchAdapterState(targetConfig, fetcher = globalThis.fetch) {
  const result = await fetchJsonAdapter(targetConfig, {
    fetcher,
    checkProviderOk: false,
  });

  if (!result?.ok || !result?.data) {
    return result;
  }

  return {
    ...result,
    data: normalizeUnraidPayload(result.data),
  };
}