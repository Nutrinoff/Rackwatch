const { config } = require('../config');
const { formatBytes, formatUptime } = require('../utils/format');

const { host: PROCURVE_HOST, community: PROCURVE_COMMUNITY, port: PROCURVE_PORT, cacheTtlMs: PROCURVE_CACHE_TTL_MS } =
  config.procurve;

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

function loadSnmp() {
  try {
    return require('net-snmp');
  } catch {
    throw new Error('net-snmp package is not installed (run npm install)');
  }
}

function snmpGetOne(snmp, session, oid) {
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

async function readSinglePort(snmp, session, port) {
  const operRaw = await snmpGetOne(snmp, session, `${OID_IF_OPER_STATUS}.${port}`);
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

  const speedBps = Number(await snmpGetOne(snmp, session, `${OID_IF_SPEED}.${port}`));
  const mbps = Number.isFinite(speedBps) && speedBps > 0 ? Math.round(speedBps / 1_000_000) : 1000;
  const rxBytesNum = Number(await snmpGetOne(snmp, session, `${OID_IF_IN_OCTETS}.${port}`));
  const txBytesNum = Number(await snmpGetOne(snmp, session, `${OID_IF_OUT_OCTETS}.${port}`));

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

async function querySwitchWithVersion(snmp, version) {
  const session = snmp.createSession(PROCURVE_HOST, PROCURVE_COMMUNITY, {
    port: PROCURVE_PORT,
    version,
    timeout: 3000,
    retries: 1,
  });

  try {
    const sysDescrRaw = await snmpGetOne(snmp, session, OID_SYS_DESCR);
    const uptimeRaw = await snmpGetOne(snmp, session, OID_SYS_UPTIME);

    const sysDescr = Buffer.isBuffer(sysDescrRaw)
      ? sysDescrRaw.toString('utf8').trim()
      : (sysDescrRaw ? String(sysDescrRaw).trim() : undefined);
    const uptimeTicks = Number(uptimeRaw);
    const uptime = Number.isFinite(uptimeTicks) && uptimeTicks >= 0
      ? formatUptime(uptimeTicks / 100, { includeMinutesWithDays: true, emptyFallback: undefined })
      : undefined;

    const ports = [];
    for (let port = 1; port <= 24; port += 1) {
      ports.push(await readSinglePort(snmp, session, port));
    }

    const activePorts = ports.filter((p) => p.status !== 'down').length;
    const deviceAlerts = [];
    if (activePorts === 0) {
      deviceAlerts.push({
        id: 'all-ports-down',
        severity: 'warning',
        message: 'All 24 switch ports report link down',
      });
    }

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
      deviceAlerts,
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

  const snmp = loadSnmp();
  let result;
  try {
    result = await querySwitchWithVersion(snmp, snmp.Version2c);
  } catch {
    result = await querySwitchWithVersion(snmp, snmp.Version1);
  }

  cachedState = { fetchedAt: now, data: result };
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
