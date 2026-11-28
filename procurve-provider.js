const snmp = require('net-snmp');

const PROCURVE_HOST = process.env.PROCURVE_HOST || '192.168.5.2';
const PROCURVE_COMMUNITY = process.env.PROCURVE_COMMUNITY || 'public';
const PROCURVE_PORT = Number(process.env.PROCURVE_PORT || 161);
const PROCURVE_CACHE_TTL_MS = Number(process.env.PROCURVE_CACHE_TTL_MS || 5000);

const OID_SYS_DESCR = '1.3.6.1.2.1.1.1.0';
const OID_SYS_UPTIME = '1.3.6.1.2.1.1.3.0';
const OID_IF_OPER_STATUS = '1.3.6.1.2.1.2.2.1.8';
const OID_IF_SPEED = '1.3.6.1.2.1.2.2.1.5';
const OID_IF_IN_OCTETS = '1.3.6.1.2.1.2.2.1.10';
const OID_IF_OUT_OCTETS = '1.3.6.1.2.1.2.2.1.16';

let cachedState = {
  fetchedAt: 0,
  data: null,
};

function formatBytes(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num < 0) return '—';
  if (num < 1024) return `${num} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let val = num;
  let idx = -1;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(val >= 100 ? 0 : 1)} ${units[idx]}`;
}

function formatUptime(hundredths) {
  const ticks = Number(hundredths);
  if (!Number.isFinite(ticks) || ticks < 0) return undefined;
  const totalSeconds = Math.floor(ticks / 100);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

function snmpGetOne(session, oid) {
  return new Promise((resolve) => {
    session.get([oid], (err, varbinds) => {
      if (err || !Array.isArray(varbinds) || !varbinds.length) {
        resolve(undefined);
        return;
      }
      const vb = varbinds[0];
      if (!vb || snmp.isVarbindError(vb)) {
        resolve(undefined);
        return;
      }
      resolve(vb.value);
    });
  });
}

async function readSinglePort(session, port) {
  const operRaw = await snmpGetOne(session, `${OID_IF_OPER_STATUS}.${port}`);
  const operStatus = Number(operRaw);
  const isUp = operStatus === 1;

  if (!isUp) {
    return {
      port,
      status: 'down',
      speedMbps: 0,
      rx: '0 B',
      tx: '0 B',
      rxBytes: 0,
      txBytes: 0,
      vlan: 'VLAN 1',
      device: 'No Link',
    };
  }

  const speedBps = Number(await snmpGetOne(session, `${OID_IF_SPEED}.${port}`));
  const mbps = Number.isFinite(speedBps) && speedBps > 0 ? Math.round(speedBps / 1_000_000) : 1000;
  const rxBytesNum = Number(await snmpGetOne(session, `${OID_IF_IN_OCTETS}.${port}`));
  const txBytesNum = Number(await snmpGetOne(session, `${OID_IF_OUT_OCTETS}.${port}`));

  const rxBytes = Number.isFinite(rxBytesNum) && rxBytesNum >= 0 ? rxBytesNum : 0;
  const txBytes = Number.isFinite(txBytesNum) && txBytesNum >= 0 ? txBytesNum : 0;

  return {
    port,
    status: mbps >= 1000 ? '1g' : '100m',
    speedMbps: mbps,
    rx: formatBytes(rxBytes),
    tx: formatBytes(txBytes),
    rxBytes,
    txBytes,
    vlan: 'VLAN 1',
    device: `Port ${String(port).padStart(2, '0')} Link Up`,
  };
}

async function querySwitchWithVersion(version) {
  const session = snmp.createSession(PROCURVE_HOST, PROCURVE_COMMUNITY, {
    port: PROCURVE_PORT,
    version,
    timeout: 3000,
    retries: 1,
  });

  try {
    const sysDescrRaw = await snmpGetOne(session, OID_SYS_DESCR);
    const uptimeRaw = await snmpGetOne(session, OID_SYS_UPTIME);

    const sysDescr = Buffer.isBuffer(sysDescrRaw)
      ? sysDescrRaw.toString('utf8').trim()
      : (sysDescrRaw ? String(sysDescrRaw).trim() : undefined);
    const uptime = formatUptime(uptimeRaw);

    const ports = [];
    for (let port = 1; port <= 24; port += 1) {
      ports.push(await readSinglePort(session, port));
    }

    const activePorts = ports.filter((p) => p.status !== 'down').length;

    return {
      ok: true,
      model: 'HP ProCurve 1810G-24',
      host: PROCURVE_HOST,
      snmpVersion: version === snmp.Version1 ? 'v1' : 'v2c',
      sysDescr,
      uptime,
      activePorts,
      totalPorts: 24,
      ports,
    };
  } finally {
    session.close();
  }
}

async function getProCurveState({ force = false } = {}) {
  const now = Date.now();
  if (!force && cachedState.data && now - cachedState.fetchedAt < PROCURVE_CACHE_TTL_MS) {
    return cachedState.data;
  }

  let result;
  try {
    result = await querySwitchWithVersion(snmp.Version2c);
  } catch {
    result = await querySwitchWithVersion(snmp.Version1);
  }

  cachedState = {
    fetchedAt: now,
    data: result,
  };

  return result;
}

async function handleProCurveRequest(req, res, sendJson) {
  try {
    const payload = await getProCurveState();
    sendJson(res, 200, payload);
  } catch (err) {
    sendJson(res, 502, {
      ok: false,
      error: err instanceof Error ? err.message : 'ProCurve SNMP query failed',
    });
  }
}

module.exports = {
  getProCurveState,
  handleProCurveRequest,
};