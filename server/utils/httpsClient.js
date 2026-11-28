const http = require('node:http');
const https = require('node:https');

const insecureHttpsAgent = new https.Agent({ rejectUnauthorized: false });

/**
 * Parse Set-Cookie headers into a Cookie header string and optional CSRF token.
 */
function parseCookiePairs(setCookieHeader) {
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];

  const cookies = new Map();
  for (const item of list) {
    const pair = item.split(';')[0]?.trim();
    if (!pair) continue;
    const eqIdx = pair.indexOf('=');
    if (eqIdx > 0) {
      const name = pair.slice(0, eqIdx).trim();
      const val = pair.slice(eqIdx + 1).trim();
      cookies.set(name, val);
    }
  }

  const cookieHeader = Array.from(cookies.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');

  const csrfToken =
    cookies.get('X-CSRF-TOKEN') ||
    cookies.get('x-csrf-token') ||
    cookies.get('csrf_token') ||
    '';

  return { cookieHeader, csrfToken, cookies };
}

/**
 * Perform an HTTP or HTTPS request with timeout and buffered UTF-8 response.
 */
function httpsRequest(url, {
  method = 'GET',
  headers = {},
  body = null,
  agent,
  rejectUnauthorized = false,
  timeoutMs = 5000,
  defaultPort,
} = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const isHttps = target.protocol === 'https:';
    const transport = isHttps ? https : http;
    const reqHeaders = { ...headers };

    if (body !== null && body !== undefined) {
      reqHeaders['Content-Length'] = Buffer.byteLength(body);
    }

    const options = {
      hostname: target.hostname,
      port: target.port || defaultPort || (isHttps ? 443 : 80),
      path: `${target.pathname}${target.search}`,
      method,
      headers: reqHeaders,
      timeout: timeoutMs,
    };

    if (isHttps) {
      options.agent = agent ?? insecureHttpsAgent;
      options.rejectUnauthorized = rejectUnauthorized;
    }

    const req = transport.request(options, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        resolve({
          status: res.statusCode || 0,
          headers: res.headers,
          text: Buffer.concat(chunks).toString('utf8'),
        });
      });
    });

    req.on('timeout', () => req.destroy(new Error(`Request timed out (${target.hostname})`)));
    req.on('error', reject);

    if (body !== null && body !== undefined) {
      req.write(body);
    }
    req.end();
  });
}

module.exports = {
  insecureHttpsAgent,
  parseCookiePairs,
  httpsRequest,
};
