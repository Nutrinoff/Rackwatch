const http = require('node:http');
const { config } = require('./config');
const { sendJson } = require('./http/json');
const { serveStaticFile, serveVersionJson } = require('./http/static');
const { handleEdgeRouterRequest } = require('./providers/edgerouter');
const { handleProCurveRequest } = require('./providers/procurve');
const { handleUniFiRequest, handleUniFiRestartRequest } = require('./providers/unifi');
const { handlePiholeRequest, handlePiholeBlockingRequest } = require('./providers/pihole');
const { handleUnraidRequest } = require('./providers/unraid');

function createServer(runtimeConfig = config) {
  return http.createServer(async (req, res) => {
    try {
      const urlPath = (req.url || '/').split('?')[0];

      if (urlPath === '/version.json') {
        serveVersionJson(res, runtimeConfig.versionFile);
        return;
      }

      if (urlPath === '/api/health') {
        sendJson(res, 200, { ok: true, service: 'rackwatch', time: new Date().toISOString() });
        return;
      }

      if (urlPath === '/api/edgerouter') {
        await handleEdgeRouterRequest(req, res, sendJson);
        return;
      }

      if (urlPath === '/api/procurve') {
        await handleProCurveRequest(req, res, sendJson);
        return;
      }

      if (urlPath === '/api/unifi') {
        await handleUniFiRequest(req, res, sendJson);
        return;
      }

      if (urlPath === '/api/unifi/restart' && req.method === 'POST') {
        await handleUniFiRestartRequest(req, res, sendJson);
        return;
      }

      if (urlPath === '/api/pihole') {
        await handlePiholeRequest(req, res, sendJson);
        return;
      }

      if (urlPath === '/api/pihole/blocking' && req.method === 'POST') {
        await handlePiholeBlockingRequest(req, res, sendJson);
        return;
      }

      if (urlPath === '/api/unraid') {
        await handleUnraidRequest(req, res, sendJson);
        return;
      }

      serveStaticFile(urlPath, res, {
        publicDir: runtimeConfig.publicDir,
        viewsDir: runtimeConfig.viewsDir,
      });
    } catch (err) {
      sendJson(res, 500, {
        ok: false,
        error: err instanceof Error ? err.message : 'Internal server error',
      });
    }
  });
}

function startServer(port = config.port) {
  const server = createServer(config);
  server.listen(port, () => {
    console.log(`rackwatch server running at http://localhost:${port}`);
  });
  return server;
}

module.exports = { createServer, startServer };