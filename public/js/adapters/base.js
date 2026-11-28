export function createAdapterResult(targetConfig, {
  ok = false,
  status = 'offline',
  error = null,
  data = null,
} = {}) {
  return {
    id: targetConfig?.id ?? 'unknown',
    name: targetConfig?.name ?? 'Unknown Target',
    ok,
    status,
    error,
    data,
  };
}

/**
 * Shared JSON polling helper for backend-proxied target adapters.
 */
export async function fetchJsonAdapter(
  targetConfig,
  {
    fetcher = globalThis.fetch,
    defaultEndpoint = '',
    missingEndpointError = 'Missing endpoint in config.js',
    proxyErrorFallback = 'Proxy reported an error',
    checkProviderOk = true,
    normalize = (raw) => raw,
  } = {}
) {
  const endpoint = targetConfig?.endpoint ?? defaultEndpoint;

  if (!endpoint) {
    return createAdapterResult(targetConfig, {
      ok: false,
      status: 'unconfigured',
      error: missingEndpointError,
    });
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

      return createAdapterResult(targetConfig, {
        ok: false,
        status: 'degraded',
        error: detail,
      });
    }

    const raw = await res.json();

    if (checkProviderOk && raw && raw.ok === false) {
      return createAdapterResult(targetConfig, {
        ok: false,
        status: raw.status || 'degraded',
        error: raw.error || proxyErrorFallback,
        data: normalize(raw),
      });
    }

    return createAdapterResult(targetConfig, {
      ok: true,
      status: raw?.status || 'online',
      data: normalize(raw),
    });
  } catch (err) {
    return createAdapterResult(targetConfig, {
      ok: false,
      status: 'offline',
      error: err instanceof Error ? err.message : 'Network error',
    });
  }
}
