const { config } = require('../config');
const { httpsRequest } = require('../utils/httpsClient');

const { apiUrl: PIHOLE_API_URL, password: PIHOLE_PASSWORD, sid: INITIAL_SID } = config.pihole;

let sessionSid = INITIAL_SID || '';

function normalizeDiagnosisMessages(messagesPayload) {
  const rawList = Array.isArray(messagesPayload?.messages)
    ? messagesPayload.messages
    : Array.isArray(messagesPayload)
      ? messagesPayload
      : [];

  return rawList
    .map((item, idx) => {
      if (typeof item === 'string') {
        return { id: `diag-${idx}`, type: 'warning', message: item, time: '' };
      }

      const text = item?.message ?? item?.plain ?? item?.text ?? item?.html ?? '';
      if (!text) return null;

      const rawType = String(item?.type ?? item?.severity ?? 'warning').toLowerCase();
      const type = rawType.includes('err') || rawType.includes('crit')
        ? 'error'
        : rawType.includes('info')
          ? 'info'
          : 'warning';

      const ts = item?.timestamp ?? item?.time;
      let time = '';
      if (typeof ts === 'number') {
        const ms = ts > 1e12 ? ts : ts * 1000;
        time = new Date(ms).toTimeString().slice(0, 8);
      } else if (typeof ts === 'string' && ts.length >= 8) {
        time = ts.slice(11, 19) || ts;
      }

      return {
        id: String(item?.id ?? `diag-${idx}`),
        type,
        message: String(text).replace(/<[^>]+>/g, ''),
        time,
      };
    })
    .filter(Boolean);
}

function normalizePiholePayload(summaryPayload, blockingPayload, messagesPayload) {
  const queriesRaw =
    summaryPayload?.queries?.total ??
    summaryPayload?.dns_queries_today ??
    summaryPayload?.queries;

  const blockedPctRaw =
    summaryPayload?.queries?.percent_blocked ??
    summaryPayload?.ads_percentage_today ??
    summaryPayload?.blockedPct;

  const gravityRaw =
    summaryPayload?.gravity?.domains_being_blocked ??
    summaryPayload?.domains_being_blocked ??
    summaryPayload?.gravityDomains;

  const blockingRaw = blockingPayload?.blocking ?? summaryPayload?.blocking;

  const queries = typeof queriesRaw === 'number' ? queriesRaw : undefined;
  const blockedPct =
    typeof blockedPctRaw === 'number'
      ? Number(blockedPctRaw.toFixed(1))
      : blockedPctRaw;
  const gravityDomains = typeof gravityRaw === 'number' ? gravityRaw : undefined;
  const blocking =
    typeof blockingRaw === 'string'
      ? blockingRaw === 'enabled' || blockingRaw === 'true'
      : typeof blockingRaw === 'boolean'
        ? blockingRaw
        : undefined;

  return {
    queries,
    blockedPct,
    gravityDomains,
    blocking,
    diagnosisMessages: normalizeDiagnosisMessages(messagesPayload),
  };
}

async function authenticateWithPassword() {
  if (!PIHOLE_PASSWORD) {
    throw new Error('Set PIHOLE_PASSWORD or PIHOLE_SID in .env');
  }

  const res = await httpsRequest(`${PIHOLE_API_URL}/auth`, {
    method: 'POST',
    timeoutMs: 5000,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ password: PIHOLE_PASSWORD }),
  });

  if (res.status < 200 || res.status >= 300) {
    throw new Error(`Pi-hole auth failed (HTTP ${res.status})`);
  }

  const payload = res.text ? JSON.parse(res.text) : null;
  const sid = payload?.session?.sid ?? payload?.sid ?? '';
  if (!sid) {
    throw new Error('Pi-hole auth response missing session sid');
  }

  sessionSid = sid;
  return sid;
}

async function piholeRequest(endpointPath, { method = 'GET', body = null } = {}) {
  if (!sessionSid && PIHOLE_PASSWORD) {
    await authenticateWithPassword();
  }

  const doRequest = (sid) => {
    const headers = { Accept: 'application/json' };
    if (body !== null && body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (sid) {
      headers['X-FTL-SID'] = sid;
    }
    return httpsRequest(`${PIHOLE_API_URL}${endpointPath}`, {
      method,
      headers,
      body: body !== null && body !== undefined ? JSON.stringify(body) : null,
      timeoutMs: 5000,
    });
  };

  let res = await doRequest(sessionSid);
  if ((res.status === 401 || res.status === 403) && PIHOLE_PASSWORD) {
    await authenticateWithPassword();
    res = await doRequest(sessionSid);
  }

  let json = null;
  try {
    json = res.text ? JSON.parse(res.text) : null;
  } catch {
    json = null;
  }

  return { ok: res.status >= 200 && res.status < 300, status: res.status, json };
}

async function getPiholeState() {
  const summaryRes = await piholeRequest('/stats/summary');
  if (!summaryRes.ok) {
    return {
      ok: false,
      id: 'N-DNS-01',
      name: 'Pi-hole',
      status: 'degraded',
      error: `HTTP ${summaryRes.status}`,
      data: null,
    };
  }

  const [blockingRes, messagesRes] = await Promise.all([
    piholeRequest('/dns/blocking').catch(() => ({ ok: false, json: null })),
    piholeRequest('/info/messages').catch(() => ({ ok: false, json: null })),
  ]);

  return {
    ok: true,
    id: 'N-DNS-01',
    name: 'Pi-hole',
    status: 'online',
    error: null,
    data: normalizePiholePayload(
      summaryRes.json,
      blockingRes.ok ? blockingRes.json : null,
      messagesRes.ok ? messagesRes.json : null
    ),
  };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON request body'));
      }
    });
    req.on('error', reject);
  });
}

async function handlePiholeRequest(req, res, sendJson) {
  try {
    const payload = await getPiholeState();
    sendJson(res, payload.ok ? 200 : 502, payload);
  } catch (err) {
    sendJson(res, 502, {
      ok: false,
      id: 'N-DNS-01',
      name: 'Pi-hole',
      status: 'offline',
      error: err instanceof Error ? err.message : 'Pi-hole unreachable',
      data: null,
    });
  }
}

async function handlePiholeBlockingRequest(req, res, sendJson) {
  try {
    const body = await readJsonBody(req);
    const blocking = Boolean(body.blocking);
    const payload = blocking ? { blocking: true } : { blocking: false, timer: Number(body.timer || 300) };

    const result = await piholeRequest('/dns/blocking', { method: 'POST', body: payload });
    if (!result.ok) {
      sendJson(res, 502, { ok: false, error: `Pi-hole HTTP ${result.status}` });
      return;
    }

    sendJson(res, 200, { ok: true, blocking, data: result.json });
  } catch (err) {
    sendJson(res, 502, {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to toggle Pi-hole blocking',
    });
  }
}

module.exports = {
  getPiholeState,
  handlePiholeRequest,
  handlePiholeBlockingRequest,
};
