const fs = require('node:fs');
const path = require('node:path');
const { sendJson } = require('./json');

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

/**
 * Recursively expand <!-- partial:path --> directives from viewsDir.
 */
function renderHtmlWithPartials(html, viewsDir, seen = new Set()) {
  return html.replace(/<!--\s*partial:([a-zA-Z0-9_./-]+)\s*-->/g, (match, relPartial) => {
    const partialPath = path.resolve(viewsDir, relPartial);
    if (!partialPath.startsWith(viewsDir + path.sep)) {
      return `<!-- invalid partial path: ${relPartial} -->`;
    }
    if (seen.has(partialPath)) {
      return `<!-- circular partial skipped: ${relPartial} -->`;
    }
    if (!fs.existsSync(partialPath)) {
      return `<!-- missing partial: ${relPartial} -->`;
    }

    const nextSeen = new Set(seen);
    nextSeen.add(partialPath);
    const content = fs.readFileSync(partialPath, 'utf8');
    return renderHtmlWithPartials(content, viewsDir, nextSeen);
  });
}

function serveStaticFile(reqPath, res, { publicDir, viewsDir }) {
  let cleanPath;
  try {
    cleanPath = decodeURIComponent(reqPath.split('?')[0]);
  } catch {
    sendJson(res, 400, { error: 'Bad request' });
    return;
  }

  const relPath = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
  const filePath = path.resolve(publicDir, relPath);

  if (!filePath.startsWith(publicDir + path.sep) && filePath !== publicDir) {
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
    if (ext === '.html') {
      fs.readFile(filePath, 'utf8', (readErr, html) => {
        if (readErr) {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Failed to render template');
          return;
        }
        const rendered = renderHtmlWithPartials(html, viewsDir);
        res.writeHead(200, {
          'Content-Type': MIME_TYPES['.html'],
          'Cache-Control': 'no-store',
        });
        res.end(rendered);
      });
      return;
    }

    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

function serveVersionJson(res, versionFile) {
  fs.readFile(versionFile, 'utf8', (err, raw) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME_TYPES['.json'],
      'Cache-Control': 'no-store',
    });
    res.end(raw);
  });
}

module.exports = {
  MIME_TYPES,
  renderHtmlWithPartials,
  serveStaticFile,
  serveVersionJson,
};
