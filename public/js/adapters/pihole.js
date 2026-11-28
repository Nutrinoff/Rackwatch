function normalizeDiagnosisMessages(messagesPayload) {
  const rawList = Array.isArray(messagesPayload?.messages)
    ? messagesPayload.messages
    : Array.isArray(messagesPayload)
      ? messagesPayload
      : [];

  return rawList
    .map((item, idx) => {
      if (typeof item === 'string') {
        return {
          id: `diag-${idx}`,
          type: 'warning',
          message: item,
          time: '',
        };
      }

      const text =
        item?.message ??
        item?.plain ??
        item?.text ??
        item?.html ??
        '';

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

  const blockingRaw =
    blockingPayload?.blocking ??
    summaryPayload?.blocking;

  const queries = typeof queriesRaw === 'number' ? queriesRaw : undefined;
  const blockedPct =
    typeof blockedPctRaw === 'number'
      ? Number(blockedPctRaw.toFixed(1))
      : blockedPctRaw;
  const gravityDomains =
    typeof gravityRaw === 'number' ? gravityRaw : undefined;
  const blocking =
    typeof blockingRaw === 'string'
      ? blockingRaw === 'enabled' || blockingRaw === 'true'
      : typeof blockingRaw === 'boolean'
        ? blockingRaw
        : undefined;

  const diagnosisMessages = normalizeDiagnosisMessages(messagesPayload);

  return {
    queries,
    blockedPct,
    gravityDomains,
    blocking,
    diagnosisMessages,
    raw: {
      summary: summaryPayload,
      blocking: blockingPayload ?? null,
      messages: messagesPayload ?? null,
    },
  };
}

async function authenticateWithPassword(authUrl, password, fetcher) {
  const res = await fetcher(authUrl, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ password }),
  });

  if (!res.ok) {
    throw new Error(`Pi-hole auth failed (HTTP ${res.status})`);
  }

  const payload = await res.json();
  const sid = payload?.session?.sid ?? payload?.sid ?? '';
  if (!sid) {
    throw new Error('Pi-hole auth response missing session sid');
  }

  return sid;
}

export async function fetchAdapterState(targetConfig, fetcher = fetch) {
  const id = targetConfig?.id ?? 'N-DNS-01';
  const name = targetConfig?.name ?? 'Pi-hole';
  const summaryUrl =
    targetConfig?.endpoint ??
    (targetConfig?.baseUrl ? `${targetConfig.baseUrl.replace(/\/+$/, '')}/stats/summary` : '');

  const apiRoot =
    targetConfig?.baseUrl?.replace(/\/+$/, '') ||
    (summaryUrl ? summaryUrl.replace(/\/stats\/summary\/?$/, '') : '');

  const blockingUrl =
    targetConfig?.blockingEndpoint ?? (apiRoot ? `${apiRoot}/dns/blocking` : '');
  const messagesUrl =
    targetConfig?.messagesEndpoint ?? (apiRoot ? `${apiRoot}/info/messages` : '');
  const authUrl =
    targetConfig?.authEndpoint ?? (apiRoot ? `${apiRoot}/auth` : '');
  const password = targetConfig?.password ?? '';

  if (!summaryUrl) {
    return {
      id,
      name,
      ok: false,
      status: 'unconfigured',
      error: 'Missing Pi-hole endpoint in config.js',
      data: null,
    };
  }

  let sid = targetConfig?.sid || '';

  const requestEndpoint = async (url, currentSid) => {
    const headers = { Accept: 'application/json' };
    if (currentSid) {
      headers['X-FTL-SID'] = currentSid;
    }
    return fetcher(url, { cache: 'no-store', headers });
  };

  try {
    if (!sid && password && authUrl) {
      sid = await authenticateWithPassword(authUrl, password, fetcher);
      targetConfig.sid = sid;
    }

    let summaryRes = await requestEndpoint(summaryUrl, sid);

    if ((summaryRes.status === 401 || summaryRes.status === 403) && password && authUrl) {
      sid = await authenticateWithPassword(authUrl, password, fetcher);
      targetConfig.sid = sid;
      summaryRes = await requestEndpoint(summaryUrl, sid);
    }

    if (!summaryRes.ok) {
      return {
        id,
        name,
        ok: false,
        status: 'degraded',
        error: `HTTP ${summaryRes.status}`,
        data: null,
      };
    }

    const summaryJson = await summaryRes.json();
    let blockingJson = null;
    let messagesJson = null;

    if (blockingUrl) {
      try {
        const blockingRes = await requestEndpoint(blockingUrl, sid);
        if (blockingRes.ok) {
          blockingJson = await blockingRes.json();
        }
      } catch {
        // Keep summary stats even if blocking lookup fails
      }
    }

    if (messagesUrl) {
      try {
        const messagesRes = await requestEndpoint(messagesUrl, sid);
        if (messagesRes.ok) {
          messagesJson = await messagesRes.json();
        }
      } catch {
        // Keep summary stats even if messages lookup fails
      }
    }

    return {
      id,
      name,
      ok: true,
      status: 'online',
      error: null,
      data: normalizePiholePayload(summaryJson, blockingJson, messagesJson),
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