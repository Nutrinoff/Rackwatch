const https = require('node:https');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { config } = require('../config');
const { formatUptime } = require('../utils/format');
const { httpsRequest, parseCookiePairs } = require('../utils/httpsClient');

const execFileAsync = promisify(execFile);

const {
  url: UNIFI_URL,
  user: UNIFI_USER,
  pass: UNIFI_PASS,
  site: UNIFI_SITE,
  allowInsecureTls: ALLOW_INSECURE_TLS,
  container: UNIFI_CONTAINER,
  dockerHost: UNIFI_DOCKER_HOST,
} = config.unifi;

const unifiAgent = new https.Agent({
  rejectUnauthorized: !ALLOW_INSECURE_TLS,
});

function assertSafeContainerName(name) {
  if (!/^[a-zA-Z0-9_.-]+$/.test(name)) {
    throw new Error('Invalid container name');
  }
  return name;
}

function normalizeBand(radioVal) {
  const r = String(radioVal || '').toLowerCase();
  if (r === 'na' || r === '5g' || r === '5' || r === 'ra' || r.includes('5')) return '5g';
  if (r === 'ng' || r === '2g' || r === '24g' || r === '2.4' || r.includes('2')) return '24g';
  return null;
}

function extractApRadios(ap) {
  const radioTable = Array.isArray(ap?.radio_table) ? ap.radio_table : [];
  const statsTable = Array.isArray(ap?.radio_table_stats) ? ap.radio_table_stats : [];

  const bands = {
    '5g': { channel: '—', clients: 0, utilization: '—' },
    '24g': { channel: '—', clients: 0, utilization: '—' },
  };

  for (const radio of radioTable) {
    const bandKey = normalizeBand(radio?.radio);
    if (!bandKey) continue;
    const ch = radio?.channel ?? radio?.current_channel;
    if (ch !== undefined && ch !== null && ch !== '') {
      bands[bandKey].channel = `CH ${ch}`;
    }
  }

  for (const stat of statsTable) {
    const bandKey = normalizeBand(stat?.radio || stat?.name);
    if (!bandKey) continue;

    const ch = stat?.channel ?? stat?.current_channel;
    if (ch !== undefined && ch !== null && ch !== '') {
      bands[bandKey].channel = `CH ${ch}`;
    }

    const numSta = stat?.['num_sta'] ?? stat?.sta_count;
    if (typeof numSta === 'number') {
      bands[bandKey].clients = numSta;
    }

    const cuTotal = stat?.cu_total ?? stat?.cu_self_rx ?? stat?.cu_self_tx;
    if (typeof cuTotal === 'number' && Number.isFinite(cuTotal)) {
      bands[bandKey].utilization = `${Math.round(cuTotal)}%`;
    }
  }

  return bands;
}

async function requestJson(url, { method = 'GET', body = null, cookie = '' } = {}) {
  const payload = body ? JSON.stringify(body) : null;
  const target = new URL(url);
  const defaultPort = target.protocol === 'https:' ? 8443 : 80;

  const res = await httpsRequest(url, {
    method,
    body: payload,
    agent: unifiAgent,
    rejectUnauthorized: !ALLOW_INSECURE_TLS,
    timeoutMs: 6000,
    defaultPort,
    headers: {
      Accept: 'application/json',
      ...(payload ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
  });

  const { cookieHeader } = parseCookiePairs(res.headers['set-cookie']);

  let parsed = null;
  try {
    parsed = res.text ? JSON.parse(res.text) : null;
  } catch {
    parsed = null;
  }

  if (res.status >= 400) {
    const err = new Error(`UniFi HTTP ${res.status}`);
    err.statusCode = res.status;
    err.cookie = cookieHeader;
    throw err;
  }

  return { data: parsed, cookie: cookieHeader };
}

async function loginSession() {
  const res = await requestJson(`${UNIFI_URL}/api/login`, {
    method: 'POST',
    body: {
      username: UNIFI_USER,
      password: UNIFI_PASS,
    },
  });

  if (!res.cookie) {
    throw new Error('UniFi login succeeded without session cookie');
  }

  return res.cookie;
}

async function fetchUniFiContainerStats() {
  try {
    const container = assertSafeContainerName(UNIFI_CONTAINER);
    const remoteCmd = [
      `docker inspect --format '{{.State.StartedAt}}|{{.State.Running}}' ${container}`,
      `docker stats --no-stream --format '{{.MemUsage}}' ${container}`,
    ].join(' && ');

    const { stdout } = await execFileAsync(
      'ssh',
      ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=4', UNIFI_DOCKER_HOST, remoteCmd],
      { timeout: 6000 }
    );

    const lines = stdout
      .trim()
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const [startedAtRaw, runningRaw] = (lines[0] || '').split('|');
    const memUsageRaw = (lines[1] || '').split('/')[0]?.trim() || '—';

    let containerUptime = '—';
    if (runningRaw === 'true' && startedAtRaw) {
      const startedMs = Date.parse(startedAtRaw);
      if (Number.isFinite(startedMs)) {
        containerUptime = formatUptime((Date.now() - startedMs) / 1000);
      }
    }

    return {
      containerRam: memUsageRaw || '—',
      containerUptime,
    };
  } catch {
    return {
      containerRam: '—',
      containerUptime: '—',
    };
  }
}

function formatAlarmTime(epochOrIso) {
  if (typeof epochOrIso === 'number' && Number.isFinite(epochOrIso)) {
    const ms = epochOrIso > 1e12 ? epochOrIso : epochOrIso * 1000;
    return new Date(ms).toTimeString().slice(0, 8);
  }
  if (typeof epochOrIso === 'string' && epochOrIso.length >= 8) {
    const parsed = Date.parse(epochOrIso);
    if (Number.isFinite(parsed)) {
      return new Date(parsed).toTimeString().slice(0, 8);
    }
  }
  return '';
}

function buildUniFiDeviceAlerts(alarms, formattedAps) {
  const alerts = [];

  for (const alarm of alarms) {
    if (!alarm || alarm.archived) continue;
    const msg = alarm.msg || alarm.key || 'UniFi controller alarm';
    const rawKey = String(alarm.key || '').toLowerCase();
    const severity =
      rawKey.includes('lost') || rawKey.includes('disconnect') || rawKey.includes('fail')
        ? 'error'
        : 'warning';
    alerts.push({
      id: `alarm-${alarm._id || alarm.id || alerts.length}`,
      severity,
      message: String(msg),
      time: formatAlarmTime(alarm.time || alarm.datetime),
    });
  }

  for (const ap of formattedAps) {
    if (ap.state !== 'online') {
      alerts.push({
        id: `ap-offline-${ap.mac || ap.name}`,
        severity: 'error',
        message: `Access Point ${ap.name} (${ap.ip}) is offline`,
        time: '',
      });
    }
  }

  return alerts;
}

async function fetchUniFiSummary() {
  if (!UNIFI_USER || !UNIFI_PASS) {
    return {
      ok: false,
      id: 'N-WLC-01',
      name: 'UniFi Controller',
      status: 'unconfigured',
      error: 'Set UNIFI_USER and UNIFI_PASS',
      data: null,
    };
  }

  const cookie = await loginSession();
  const basePath = `${UNIFI_URL}/api/s/${encodeURIComponent(UNIFI_SITE)}`;

  const [devicesRes, clientsRes, alarmsRes, containerStats] = await Promise.all([
    requestJson(`${basePath}/stat/device`, { cookie }),
    requestJson(`${basePath}/stat/sta`, { cookie }),
    requestJson(`${basePath}/list/alarm?archived=false`, { cookie }).catch(() => ({ data: { data: [] } })),
    fetchUniFiContainerStats(),
  ]);

  const devices = Array.isArray(devicesRes.data?.data) ? devicesRes.data.data : [];
  const clients = Array.isArray(clientsRes.data?.data) ? clientsRes.data.data : [];
  const alarms = Array.isArray(alarmsRes.data?.data) ? alarmsRes.data.data : [];

  const aps = devices.filter((d) => d.type === 'uap');
  const onlineAps = aps.filter((d) => d.state === 1);
  const wirelessClients = clients.filter((c) => !c.is_wired);
  const parsedUrl = new URL(UNIFI_URL);

  const formattedClients = wirelessClients.map((c) => ({
    name: c.name || c.hostname || c.mac || 'wireless-client',
    mac: c.mac || '',
    ip: c.ip || '—',
    apMac: c.ap_mac || '',
    band: normalizeBand(c.radio) || '5g',
    signal: typeof c.signal === 'number' ? c.signal : null,
  }));

  const formattedAps = aps.map((ap) => {
    const radios = extractApRadios(ap);
    const apClients = formattedClients.filter(
      (c) => ap.mac && c.apMac && c.apMac.toLowerCase() === String(ap.mac).toLowerCase()
    );

    const band5gClients =
      radios['5g'].clients > 0
        ? radios['5g'].clients
        : apClients.filter((c) => c.band === '5g').length;
    const band24gClients =
      radios['24g'].clients > 0
        ? radios['24g'].clients
        : apClients.filter((c) => c.band === '24g').length;

    return {
      name: ap.name || ap.mac,
      model: ap.model || 'UAP',
      mac: ap.mac,
      ip: ap.ip || '—',
      state: ap.state === 1 ? 'online' : 'offline',
      uptime: formatUptime(ap.uptime),
      clients: ap['num_sta'] ?? 0,
      satisfaction: ap.satisfaction ?? null,
      radios: {
        '5g': { ...radios['5g'], clients: band5gClients },
        '24g': { ...radios['24g'], clients: band24gClients },
      },
    };
  });

  return {
    ok: true,
    id: 'N-WLC-01',
    name: 'UniFi Controller',
    status: 'online',
    error: null,
    data: {
      url: UNIFI_URL,
      host: parsedUrl.hostname,
      port: parsedUrl.port || '8443',
      site: UNIFI_SITE,
      apCount: aps.length,
      onlineApCount: onlineAps.length,
      clientCount: wirelessClients.length,
      totalClientCount: clients.length,
      containerRam: containerStats.containerRam,
      containerUptime: containerStats.containerUptime,
      accessPoints: formattedAps,
      wirelessClients: formattedClients,
      deviceAlerts: buildUniFiDeviceAlerts(alarms, formattedAps),
    },
  };
}

async function handleUniFiRequest(req, res, sendJson) {
  try {
    const payload = await fetchUniFiSummary();
    sendJson(res, payload.ok ? 200 : 503, payload);
  } catch (err) {
    sendJson(res, 502, {
      ok: false,
      id: 'N-WLC-01',
      name: 'UniFi Controller',
      status: 'offline',
      error: err instanceof Error ? err.message : 'UniFi unreachable',
      data: null,
    });
  }
}

async function handleUniFiRestartRequest(req, res, sendJson) {
  try {
    const container = assertSafeContainerName(UNIFI_CONTAINER);
    await execFileAsync(
      'ssh',
      ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=4', UNIFI_DOCKER_HOST, `docker restart ${container}`],
      { timeout: 15000 }
    );
    sendJson(res, 200, { ok: true, container });
  } catch (err) {
    sendJson(res, 502, {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to restart UniFi container',
    });
  }
}

module.exports = {
  fetchUniFiSummary,
  handleUniFiRequest,
  handleUniFiRestartRequest,
};
