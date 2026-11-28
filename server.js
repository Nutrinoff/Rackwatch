const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { handleEdgeRouterRequest } = require('./edgerouter-provider');
const { handleProCurveRequest } = require('./procurve-provider');

const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT || 3000);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

function serveStaticFile(reqPath, res) {
  const cleanPath = decodeURIComponent(reqPath.split('?')[0]);
  const relPath = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
  const filePath = path.resolve(PUBLIC_DIR, relPath);

  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== PUBLIC_DIR) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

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

  serveStaticFile(urlPath, res);
});

server.listen(PORT, () => {
  console.log(`rackwatch server running at http://localhost:${PORT}`);
});