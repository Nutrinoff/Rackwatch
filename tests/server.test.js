const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const path = require('node:path');
const { formatBytes, formatUptime } = require('../server/utils/format');
const { renderHtmlWithPartials } = require('../server/http/static');
const { createServer } = require('../server/index');
const { config } = require('../server/config');

function dispatchRequest(server, { method = 'GET', url = '/' } = {}) {
  return new Promise((resolve) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = url;
    req.headers = {};

    const chunks = [];
    const res = new EventEmitter();
    res.statusCode = 200;
    res.headers = {};
    res.writeHead = (statusCode, headers = {}) => {
      res.statusCode = statusCode;
      Object.assign(res.headers, headers);
      return res;
    };
    res.write = (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      return true;
    };
    res.end = (chunk) => {
      if (chunk !== undefined && chunk !== null) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      resolve({
        status: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      });
    };

    server.emit('request', req, res);
  });
}

test('formatBytes formats byte counts cleanly', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(1048576), '1.0 MB');
  assert.equal(formatBytes(-1), '—');
});

test('formatUptime formats durations cleanly', () => {
  assert.equal(formatUptime(0), '—');
  assert.equal(formatUptime(120), '2m');
  assert.equal(formatUptime(3660), '1h 1m');
  assert.equal(formatUptime(90060), '1d 1h');
  assert.equal(formatUptime(90060, { includeMinutesWithDays: true }), '1d 1h 1m');
});

test('renderHtmlWithPartials expands valid partials and blocks traversal', () => {
  const viewsDir = path.join(config.rootDir, 'views');
  const html = '<div><!-- partial:cards/pihole.html --></div><!-- partial:../server.js -->';
  const rendered = renderHtmlWithPartials(html, viewsDir);

  assert.match(rendered, /Pi-hole DNS/);
  assert.match(rendered, /invalid partial path/);
});

test('HTTP server serves /api/health, /version.json, and rendered /', async () => {
  const server = createServer(config);

  const healthRes = await dispatchRequest(server, { url: '/api/health' });
  assert.equal(healthRes.status, 200);
  const health = JSON.parse(healthRes.body);
  assert.equal(health.ok, true);
  assert.equal(health.service, 'rackwatch');

  const versionRes = await dispatchRequest(server, { url: '/version.json' });
  assert.equal(versionRes.status, 200);
  const version = JSON.parse(versionRes.body);
  assert.equal(version.name, 'rackwatch');

  const indexRes = await dispatchRequest(server, { url: '/' });
  assert.equal(indexRes.status, 200);
  assert.match(indexRes.body, /RACKWATCH/);
  assert.match(indexRes.body, /EdgeRouter X/);
  assert.doesNotMatch(indexRes.body, /<!--\s*partial:/);

  const missingRes = await dispatchRequest(server, { url: '/does-not-exist' });
  assert.equal(missingRes.status, 404);
});
