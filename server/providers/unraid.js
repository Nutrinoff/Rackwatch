const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { config } = require('../config');
const { formatBytes, formatUptime } = require('../utils/format');

const execFileAsync = promisify(execFile);

const { sshHost: UNRAID_SSH_HOST, cacheTtlMs: UNRAID_CACHE_TTL_MS } = config.unraid;

let cachedState = {
  fetchedAt: 0,
  data: null,
};

function parseIniSections(rawText) {
  const sections = {};
  let current = null;

  for (const line of String(rawText || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith(';')) continue;

    const secMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (secMatch) {
      current = secMatch[1].trim();
      sections[current] = {};
      continue;
    }

    if (!current) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;

    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    sections[current][key] = val;
  }

  return sections;
}

function parseDfLine(line) {
  const parts = line.trim().split(/\s+/);
  if (parts.length < 6) return null;
  const total = Number(parts[1]);
  const used = Number(parts[2]);
  const avail = Number(parts[3]);
  const mount = parts.slice(5).join(' ');
  if (!Number.isFinite(total) || !Number.isFinite(used)) return null;
  return {
    mount,
    totalBytes: total,
    usedBytes: used,
    freeBytes: Number.isFinite(avail) ? avail : Math.max(0, total - used),
  };
}

async function collectUnraidTelemetry() {
  const script = [
    'echo "===UPTIME==="; cat /proc/uptime',
    'echo "===KERNEL==="; uname -r 2>/dev/null || true',
    'echo "===LOAD==="; cat /proc/loadavg; nproc',
    'echo "===MEM==="; awk \'/MemTotal|MemAvailable/{print $1, $2}\' /proc/meminfo',
    'echo "===DF==="; df -B1 / /mnt/user /mnt/cache 2>/dev/null || true',
    'echo "===DISKS==="; cat /usr/local/emhttp/state/disks.ini 2>/dev/null || true',
    'echo "===DOCKER==="; docker ps -a --format "{{.State}}" 2>/dev/null || true',
  ].join('; ');

  const { stdout } = await execFileAsync(
    'ssh',
    ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=4', UNRAID_SSH_HOST, script],
    { timeout: 8000 }
  );

  const sections = {};
  let activeKey = null;
  for (const line of stdout.split(/\r?\n/)) {
    const marker = line.trim().match(/^===([A-Z]+)===$/);
    if (marker) {
      activeKey = marker[1];
      sections[activeKey] = [];
    } else if (activeKey) {
      sections[activeKey].push(line);
    }
  }

  // Uptime & kernel
  const uptimeSec = Number((sections.UPTIME?.[0] || '').trim().split(/\s+/)[0]);
  const uptime = Number.isFinite(uptimeSec) && uptimeSec >= 0 ? formatUptime(uptimeSec) : '—';
  const kernel = (sections.KERNEL?.[0] || '').trim();
  const uptimeVal = uptime;
  const uptimeMeta = kernel ? `Kernel ${kernel}` : 'Host online';

  // CPU load & load averages
  const loadLines = (sections.LOAD || []).map((l) => l.trim()).filter(Boolean);
  const loadParts = (loadLines[0] || '').trim().split(/\s+/);
  const load1m = Number(loadParts[0]);
  const load5m = Number(loadParts[1]);
  const cores = Math.max(1, Number(loadLines[1] || 1));

  const cpuPct = Number.isFinite(load1m) ? Math.min(100, Math.round((load1m / cores) * 100)) : null;
  const cpuLoad = cpuPct !== null ? `${cpuPct}%` : '—';
  const cpuMeta = `${cores} ${cores === 1 ? 'core' : 'cores'}`;
  const loadAvgVal =
    Number.isFinite(load1m) && Number.isFinite(load5m)
      ? `${load1m.toFixed(2)} ${load5m.toFixed(2)}`
      : '—';

  // RAM
  let memTotalKb = 0;
  let memAvailKb = 0;
  for (const line of sections.MEM || []) {
    const [k, v] = line.trim().split(/\s+/);
    if (k === 'MemTotal:') memTotalKb = Number(v);
    if (k === 'MemAvailable:') memAvailKb = Number(v);
  }

  const memUsedBytes =
    memTotalKb > 0 && memAvailKb >= 0 ? Math.max(0, (memTotalKb - memAvailKb) * 1024) : null;
  const memTotalBytes = memTotalKb > 0 ? memTotalKb * 1024 : null;
  const ramUsed = memUsedBytes !== null ? formatBytes(memUsedBytes) : '—';
  const ramPct =
    memUsedBytes !== null && memTotalBytes > 0
      ? `${Math.round((memUsedBytes / memTotalBytes) * 100)}% of ${formatBytes(memTotalBytes)}`
      : '—';

  // Filesystems
  let rootDf = null;
  let userDf = null;
  let cacheDf = null;
  for (const line of sections.DF || []) {
    const parsed = parseDfLine(line);
    if (!parsed) continue;
    if (parsed.mount === '/') rootDf = parsed;
    if (parsed.mount === '/mnt/user') userDf = parsed;
    if (parsed.mount === '/mnt/cache') cacheDf = parsed;
  }

  const arrayUsedPct =
    userDf && userDf.totalBytes > 0 ? (userDf.usedBytes / userDf.totalBytes) * 100 : null;

  const cacheSummary =
    cacheDf && cacheDf.totalBytes > 0
      ? `${formatBytes(cacheDf.usedBytes)} / ${formatBytes(cacheDf.totalBytes)}`
      : '—';

  const rootfsPct =
    rootDf && rootDf.totalBytes > 0
      ? `${Math.round((rootDf.usedBytes / rootDf.totalBytes) * 100)}%`
      : '—';
  const rootfsMeta =
    rootDf && rootDf.totalBytes > 0
      ? `${formatBytes(rootDf.freeBytes)} free`
      : '—';

  // Containers
  const dockerStates = (sections.DOCKER || []).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const runningCount = dockerStates.filter((s) => s === 'running').length;
  const totalContainers = dockerStates.length;
  const containersVal = totalContainers > 0 ? `${runningCount}/${totalContainers}` : '—';
  const containersMeta =
    totalContainers > 0
      ? (runningCount === totalContainers ? 'All running' : `${totalContainers - runningCount} stopped`)
      : 'No containers';

  // Host & array state from disks.ini
  const diskSections = parseIniSections((sections.DISKS || []).join('\n'));
  const hostname =
    diskSections.var?.NAME ||
    diskSections.var?.SERVER_NAME ||
    UNRAID_SSH_HOST.split('@').pop() ||
    'Unraid';
  const version = diskSections.var?.version || 'Unraid OS';
  const rawMdState = String(diskSections.var?.mdState || '').trim();
  const loadAvgMeta = rawMdState ? `Array ${rawMdState.toLowerCase()}` : 'Array started';

  return {
    hostname,
    version,
    uptime,
    arrayUsedFormatted: userDf ? formatBytes(userDf.usedBytes) : '—',
    arrayTotalFormatted: userDf ? formatBytes(userDf.totalBytes) : '—',
    arrayFreeFormatted: userDf ? formatBytes(userDf.freeBytes) : '—',
    arrayUsedPct,
    cacheSummary,
    cpuLoad,
    cpuMeta,
    ramUsed,
    ramPct,
    containersVal,
    containersMeta,
    loadAvgVal,
    loadAvgMeta,
    rootfsPct,
    rootfsMeta,
    uptimeVal,
    uptimeMeta,
  };
}

async function getUnraidState({ force = false } = {}) {
  const now = Date.now();
  if (!force && cachedState.data && now - cachedState.fetchedAt < UNRAID_CACHE_TTL_MS) {
    return {
      ok: true,
      id: 'S-ST-01',
      name: 'Unraid Server',
      status: 'online',
      error: null,
      data: cachedState.data,
    };
  }

  const data = await collectUnraidTelemetry();
  cachedState = { fetchedAt: now, data };

  return {
    ok: true,
    id: 'S-ST-01',
    name: 'Unraid Server',
    status: 'online',
    error: null,
    data,
  };
}

async function handleUnraidRequest(req, res, sendJson) {
  try {
    const payload = await getUnraidState();
    sendJson(res, 200, payload);
  } catch (err) {
    sendJson(res, 502, {
      ok: false,
      id: 'S-ST-01',
      name: 'Unraid Server',
      status: 'offline',
      error: err instanceof Error ? err.message : 'Unraid SSH telemetry failed',
      data: null,
    });
  }
}

module.exports = {
  getUnraidState,
  handleUnraidRequest,
};