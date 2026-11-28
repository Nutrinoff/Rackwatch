const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

function importAdapter(relPath) {
  const fullPath = path.resolve(__dirname, '..', 'public', 'js', 'adapters', relPath);
  return import(pathToFileURL(fullPath).href);
}

function mockJsonResponse(body, { ok = true, status = 200 } = {}) {
  return async () => ({
    ok,
    status,
    async json() {
      return body;
    },
  });
}

test('edgerouter adapter normalizes online payload', async () => {
  const { fetchAdapterState } = await importAdapter('edgerouter.js');
  const res = await fetchAdapterState(
    { id: 'N-GW-01', name: 'EdgeRouter X', endpoint: '/api/edgerouter' },
    mockJsonResponse({
      ok: true,
      hostname: 'erx-gw',
      lanGateway: '192.168.5.1',
      activeLeases: [{ ip: '192.168.5.50', mac: 'aa:bb:cc:dd:ee:ff', hostname: 'nas' }],
      staticLeases: [],
    })
  );

  assert.equal(res.ok, true);
  assert.equal(res.status, 'online');
  assert.equal(res.data.hostname, 'erx-gw');
  assert.equal(res.data.dhcpLeaseCount, 1);
});

test('unifi adapter computes onlineApCount and clientCount fallback', async () => {
  const { fetchAdapterState } = await importAdapter('unifi.js');
  const res = await fetchAdapterState(
    { id: 'N-WLC-01', name: 'UniFi Controller', endpoint: '/api/unifi' },
    mockJsonResponse({
      ok: true,
      data: {
        accessPoints: [
          { name: 'AP-1', state: 'online', clients: 4 },
          { name: 'AP-2', state: 'offline', clients: 0 },
        ],
      },
    })
  );

  assert.equal(res.ok, true);
  assert.equal(res.data.apCount, 2);
  assert.equal(res.data.onlineApCount, 1);
  assert.equal(res.data.clientCount, 4);
});

test('procurve and generic adapters handle HTTP errors cleanly', async () => {
  const { fetchAdapterState: fetchProCurve } = await importAdapter('procurve.js');
  const { fetchAdapterState: fetchUnraid } = await importAdapter('unraid.js');

  const degraded = await fetchProCurve(
    { id: 'N-SW-01', name: 'ProCurve', endpoint: '/api/procurve' },
    mockJsonResponse({ error: 'SNMP timeout' }, { ok: false, status: 502 })
  );
  assert.equal(degraded.ok, false);
  assert.equal(degraded.status, 'degraded');
  assert.equal(degraded.error, 'HTTP 502 (SNMP timeout)');

  const offline = await fetchUnraid(
    { id: 'S-ST-01', name: 'Unraid', endpoint: '/api/unraid' },
    async () => {
      throw new Error('ECONNREFUSED');
    }
  );
  assert.equal(offline.ok, false);
  assert.equal(offline.status, 'offline');
  assert.equal(offline.error, 'ECONNREFUSED');
});

test('pihole adapter unwraps backend proxy payload', async () => {
  const { fetchAdapterState } = await importAdapter('pihole.js');
  const res = await fetchAdapterState(
    { id: 'N-DNS-01', name: 'Pi-hole', endpoint: '/api/pihole' },
    mockJsonResponse({
      ok: true,
      data: {
        queries: 1234,
        blockedPct: 18.5,
        gravityDomains: 150000,
        blocking: true,
        diagnosisMessages: [{ id: '1', type: 'warning', message: 'Test warning', time: '12:00:00' }],
      },
    })
  );

  assert.equal(res.ok, true);
  assert.equal(res.data.queries, 1234);
  assert.equal(res.data.diagnosisMessages.length, 1);
});
