export async function fetchAdapterState(targetConfig, fetcher = fetch) {
  try {
    const res = await fetcher(targetConfig.endpoint, { cache: 'no-store' });
    if (!res.ok) {
      return {
        id: targetConfig.id,
        name: targetConfig.name,
        ok: false,
        status: 'degraded',
        error: `HTTP ${res.status}`,
        data: null,
      };
    }
    const raw = await res.json();
    return {
      id: targetConfig.id,
      name: targetConfig.name,
      ok: true,
      status: 'online',
      error: null,
      data: raw,
    };
  } catch (err) {
    return {
      id: targetConfig.id,
      name: targetConfig.name,
      ok: false,
      status: 'offline',
      error: err instanceof Error ? err.message : 'Network error',
      data: null,
    };
  }
}