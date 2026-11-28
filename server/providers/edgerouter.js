const { config } = require('../config');
const { httpsRequest, parseCookiePairs } = require('../utils/httpsClient');

const { url: EDGEROUTER_URL, user: EDGEROUTER_USER, pass: EDGEROUTER_PASS, wanIf: EDGEROUTER_WAN_IF, configCacheTtlMs } =
  config.edgerouter;

const authState = {
  cookieHeader: '',
  csrfToken: '',
  loginPromise: null,
};

let cachedConfig = {
  fetchedAt: 0,
  data: null,
};

function edgeRequest(urlPath, { method = 'GET', body = null, cookie = '', csrfToken = '' } = {}) {
  const targetUrl = new URL(urlPath, EDGEROUTER_URL).toString();
  const headers = {
    Accept: 'application/json, text/plain, */*',
  };

  if (cookie) headers.Cookie = cookie;
  if (csrfToken) headers['X-CSRF-TOKEN'] = csrfToken;
  if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';

  return httpsRequest(targetUrl, {
    method,
    headers,
    body,
    timeoutMs: 5000,
    defaultPort: 443,
  });
}

async function loginEdgeRouter({ force = false } = {}) {
  if (!EDGEROUTER_USER || !EDGEROUTER_PASS) {
    throw new Error('Set EDGEROUTER_USER and EDGEROUTER_PASS environment variables');
  }

  if (!force && authState.cookieHeader) {
    return authState;
  }

  if (authState.loginPromise) {
    return authState.loginPromise;
  }

  authState.loginPromise = (async () => {
    try {
      const formBody = new URLSearchParams({
        username: EDGEROUTER_USER,
        password: EDGEROUTER_PASS,
      }).toString();

      const res = await edgeRequest('/', { method: 'POST', body: formBody });
      const parsed = parseCookiePairs(res.headers['set-cookie']);

      if (!parsed.cookieHeader || res.text.includes('username or password you entered is incorrect')) {
        throw new Error('EdgeRouter login failed (check username/password)');
      }

      authState.cookieHeader = parsed.cookieHeader;
      authState.csrfToken = parsed.csrfToken;
      return authState;
    } finally {
      authState.loginPromise = null;
    }
  })();

  return authState.loginPromise;
}

async function authenticatedEdgeJson(urlPath) {
  let session = await loginEdgeRouter();
  let res = await edgeRequest(urlPath, {
    cookie: session.cookieHeader,
    csrfToken: session.csrfToken,
  });

  if (res.status === 401 || res.status === 403 || res.text.trim().startsWith('<')) {
    session = await loginEdgeRouter({ force: true });
    res = await edgeRequest(urlPath, {
      cookie: session.cookieHeader,
      csrfToken: session.csrfToken,
    });
  }

  try {
    return { ok: true, status: res.status, json: JSON.parse(res.text) };
  } catch {
    return { ok: false, status: res.status, rawText: res.text.slice(0, 300) };
  }
}

function fetchEdgeOsJson(dataKey) {
  return authenticatedEdgeJson(`/api/edge/data.json?data=${encodeURIComponent(dataKey)}`);
}

async function fetchEdgeOsConfigCached() {
  const now = Date.now();
  if (cachedConfig.data && now - cachedConfig.fetchedAt < configCacheTtlMs) {
    return cachedConfig.data;
  }

  const res = await authenticatedEdgeJson('/api/edge/get.json');
  if (res.ok && res.json && typeof res.json === 'object') {
    const cfgTree = res.json.GET ?? res.json.output ?? res.json;
    cachedConfig = { fetchedAt: now, data: cfgTree };
    return cfgTree;
  }

  return cachedConfig.data;
}

function extractWanIpv4(routesList, wanIf) {
  if (!Array.isArray(routesList)) return undefined;
  for (const r of routesList) {
    if (r?.pfx === '0.0.0.0/0') {
      const nhList = Array.isArray(r.nh) ? r.nh : [];
      const match =
        nhList.find((nh) => nh?.intf === wanIf && nh?.via) ||
        nhList.find((nh) => nh?.via);
      if (match?.via) return match.via;
    }
  }
  return undefined;
}

function deriveLanGateway(cfgTree, routesList) {
  try {
    const parsedUrl = new URL(EDGEROUTER_URL);
    if (parsedUrl.hostname) return parsedUrl.hostname;
  } catch {
    // Ignore invalid URL
  }

  if (Array.isArray(routesList)) {
    const lanRoute = routesList.find(
      (r) => typeof r?.pfx === 'string' && r.pfx.startsWith('192.168.5.') && r.nh?.some((n) => n?.intf === 'switch0')
    );
    if (lanRoute) {
      const parts = lanRoute.pfx.split('/')[0].split('.');
      if (parts.length === 4) {
        parts[3] = '1';
        return parts.join('.');
      }
    }
  }

  if (cfgTree && typeof cfgTree === 'object') {
    return '192.168.5.1';
  }
  return '192.168.5.1';
}

function normalizeMac(mac) {
  return typeof mac === 'string' ? mac.trim().toLowerCase() : '';
}

function extractArpSets(arpRes) {
  const seenMacs = new Set();
  const seenIps = new Set();

  if (!arpRes?.ok || !arpRes.json) {
    return { seenMacs, seenIps };
  }

  const arpOut = arpRes.json.output ?? arpRes.json;

  const recordEntry = (ipVal, entryObj) => {
    const ip = typeof ipVal === 'string' ? ipVal.trim() : '';
    if (ip && !ip.includes(':')) seenIps.add(ip);

    if (entryObj && typeof entryObj === 'object') {
      const rawMac =
        entryObj.mac ||
        entryObj.macaddr ||
        entryObj.hwaddr ||
        entryObj['mac-address'] ||
        entryObj['lladdr'] ||
        '';
      const mac = normalizeMac(rawMac);
      if (mac && mac !== '00:00:00:00:00:00') {
        seenMacs.add(mac);
      }
      const nestedIp = entryObj.ip || entryObj.ipaddr || entryObj.address || '';
      if (typeof nestedIp === 'string' && nestedIp.trim() && !nestedIp.includes(':')) {
        seenIps.add(nestedIp.trim());
      }
    }
  };

  if (Array.isArray(arpOut)) {
    for (const item of arpOut) {
      if (item && typeof item === 'object') {
        recordEntry(item.ip || item.ipaddr || item.address || '', item);
      }
    }
  } else if (arpOut && typeof arpOut === 'object') {
    for (const [key, val] of Object.entries(arpOut)) {
      if (Array.isArray(val)) {
        for (const item of val) {
          if (item && typeof item === 'object') {
            recordEntry(item.ip || item.ipaddr || key, item);
          }
        }
      } else if (val && typeof val === 'object') {
        recordEntry(val.ip || val.ipaddr || key, val);
      }
    }
  }

  return { seenMacs, seenIps };
}

function extractActiveLeases(leasesOut) {
  const pools = leasesOut?.['dhcp-server-leases'];
  if (!pools || typeof pools !== 'object') return [];

  const list = [];
  for (const [poolName, poolEntries] of Object.entries(pools)) {
    if (!poolEntries || typeof poolEntries !== 'object') continue;
    for (const [ip, entry] of Object.entries(poolEntries)) {
      if (!entry || typeof entry !== 'object') continue;
      list.push({
        ip,
        mac: entry.mac || '',
        hostname: entry['client-hostname'] || '',
        pool: entry.pool || poolName,
        expiration: entry.expiration || '',
      });
    }
  }
  return list;
}

function findStaticMappingsWithPath(node, pathParts = [], out = []) {
  if (!node || typeof node !== 'object') return out;

  for (const [key, value] of Object.entries(node)) {
    if (key === 'static-mapping' && value && typeof value === 'object') {
      out.push({ mapping: value, path: [...pathParts, key] });
    } else if (value && typeof value === 'object') {
      findStaticMappingsWithPath(value, [...pathParts, key], out);
    }
  }

  return out;
}

function extractStaticLeases(cfgTree, activeLeases, { seenMacs, seenIps }) {
  if (!cfgTree || typeof cfgTree !== 'object') return [];

  const activeByMac = new Map();
  const activeByIp = new Map();

  for (const lease of activeLeases) {
    const macKey = normalizeMac(lease.mac);
    if (macKey) activeByMac.set(macKey, lease);
    if (lease.ip) activeByIp.set(lease.ip, lease);
  }

  const found = findStaticMappingsWithPath(cfgTree);
  const reservations = [];

  for (const { mapping, path } of found) {
    const netIdx = path.indexOf('shared-network-name');
    const pool = netIdx >= 0 && path[netIdx + 1] ? path[netIdx + 1] : undefined;

    for (const [name, details] of Object.entries(mapping)) {
      if (!details || typeof details !== 'object') continue;
      const ip = details['ip-address'] || '';
      const mac = details['mac-address'] || '';
      const macKey = normalizeMac(mac);

      const matchedLease =
        (macKey && activeByMac.get(macKey)) ||
        (ip ? activeByIp.get(ip) : undefined);

      const seenInArp =
        Boolean(macKey && seenMacs.has(macKey)) ||
        Boolean(ip && seenIps.has(ip));

      const inUse = Boolean(matchedLease) || seenInArp;

      reservations.push({
        name,
        ip,
        mac,
        ...(pool ? { pool } : {}),
        inUse,
        activitySource: matchedLease ? 'dhcp' : (seenInArp ? 'arp' : 'none'),
        ...(matchedLease
          ? {
              activeHostname: matchedLease.hostname || name,
              expiration: matchedLease.expiration || '',
            }
          : {}),
      });
    }
  }

  return reservations;
}

async function getEdgeRouterState() {
  await loginEdgeRouter();

  const [sys, routesRes, leasesRes, arpRes, cfgTree] = await Promise.all([
    fetchEdgeOsJson('sys_info'),
    fetchEdgeOsJson('routes'),
    fetchEdgeOsJson('dhcp_leases'),
    fetchEdgeOsJson('arp').catch(() => null),
    fetchEdgeOsConfigCached().catch(() => null),
  ]);

  const sysOut = sys.json?.output ?? sys.json ?? {};
  const routesList = Array.isArray(routesRes.json?.output) ? routesRes.json.output : [];
  const leasesOut = leasesRes.json?.output ?? {};
  const arpSets = extractArpSets(arpRes);
  const wanIpv4 = extractWanIpv4(routesList, EDGEROUTER_WAN_IF);
  const lanGateway = deriveLanGateway(cfgTree, routesList);
  const activeLeases = extractActiveLeases(leasesOut);
  const staticLeases = extractStaticLeases(cfgTree, activeLeases, arpSets);
  const hostname = cfgTree?.system?.['host-name'] || sysOut.hostname || undefined;

  const deviceAlerts = [];
  if (!wanIpv4) {
    deviceAlerts.push({
      id: 'wan-no-ip',
      severity: 'warning',
      message: `No default WAN IPv4 gateway detected on ${EDGEROUTER_WAN_IF}`,
    });
  }
  if (!routesRes.ok) {
    deviceAlerts.push({
      id: 'routes-fetch-warn',
      severity: 'warning',
      message: 'Failed to parse EdgeOS routing table',
    });
  }
  if (!leasesRes.ok) {
    deviceAlerts.push({
      id: 'leases-fetch-warn',
      severity: 'warning',
      message: 'Failed to parse EdgeOS DHCP leases',
    });
  }

  return {
    ok: true,
    hostname,
    lanGateway,
    wanIpv4,
    swVer: sysOut.sw_ver,
    wanIf: EDGEROUTER_WAN_IF,
    dhcpLeaseCount: activeLeases.length,
    activeLeases,
    staticLeases,
    routes: routesList,
    dhcpLeases: leasesOut,
    deviceAlerts,
  };
}

async function handleEdgeRouterRequest(req, res, sendJson) {
  try {
    const payload = await getEdgeRouterState();
    sendJson(res, 200, payload);
  } catch (err) {
    sendJson(res, 502, {
      ok: false,
      error: err instanceof Error ? err.message : 'EdgeRouter proxy error',
    });
  }
}

module.exports = {
  getEdgeRouterState,
  handleEdgeRouterRequest,
};
