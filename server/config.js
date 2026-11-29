const fs = require('node:fs');
const path = require('node:path');

/**
 * Load key=value pairs from a local .env file without overriding existing env vars.
 */
function loadDotEnv(envPath = path.resolve(process.cwd(), '.env')) {
  if (!fs.existsSync(envPath)) return;

  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;

    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const ROOT_DIR = path.resolve(__dirname, '..');

const config = {
  rootDir: ROOT_DIR,
  publicDir: path.join(ROOT_DIR, 'public'),
  viewsDir: path.join(ROOT_DIR, 'views'),
  versionFile: path.join(ROOT_DIR, 'version.json'),
  port: Number(process.env.PORT || 3000),

  edgerouter: {
    url: process.env.EDGEROUTER_URL || 'https://192.168.5.1',
    user: process.env.EDGEROUTER_USER || '',
    pass: process.env.EDGEROUTER_PASS || '',
    wanIf: process.env.EDGEROUTER_WAN_IF || 'eth0',
    configCacheTtlMs: 60_000,
  },

  procurve: {
    host: process.env.PROCURVE_HOST || '192.168.5.2',
    community: process.env.PROCURVE_COMMUNITY || 'public',
    port: Number(process.env.PROCURVE_PORT || 161),
    cacheTtlMs: Number(process.env.PROCURVE_CACHE_TTL_MS || 5000),
  },

  unifi: {
    url: (process.env.UNIFI_URL || 'https://192.168.5.98:8443').replace(/\/+$/, ''),
    user: process.env.UNIFI_USER || '',
    pass: process.env.UNIFI_PASS || '',
    site: process.env.UNIFI_SITE || 'default',
    allowInsecureTls: process.env.UNIFI_ALLOW_INSECURE_TLS !== 'false',
    container: process.env.UNIFI_CONTAINER || 'unifi-network-application',
    dockerHost: process.env.UNIFI_DOCKER_HOST || 'root@192.168.5.10',
  },

  pihole: {
    apiUrl: (process.env.PIHOLE_API_URL || 'http://192.168.5.21/api').replace(/\/+$/, ''),
    password: process.env.PIHOLE_PASSWORD || '',
    sid: process.env.PIHOLE_SID || '',
  },
  unraid: {
    sshHost: process.env.UNRAID_SSH_HOST || process.env.UNIFI_DOCKER_HOST || 'root@192.168.5.10',
    graphqlUrl: process.env.UNRAID_GRAPHQL_URL || '',
    apiKey: process.env.UNRAID_API_KEY || '',
    cacheTtlMs: Number(process.env.UNRAID_CACHE_TTL_MS || 5000),
  },
};

module.exports = { config, loadDotEnv };
