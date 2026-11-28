const targets = [
  { code: 'N-GW-01', name: 'EdgeRouter X', metric: 'WAN ↓ 410 / ↑ 88 Mbps', state: '14d 06h up', status: 'ok' },
  { code: 'N-SW-01', name: 'HP ProCurve 1810G-24', metric: '11/24 ports active', state: '1GbE LAN', status: 'ok' },
  { code: 'N-AP-01', name: 'UniFi UAP-AC-Lite', metric: '14 clients · 5GHz', state: 'Ch 36 · -54 dBm', status: 'ok' },
  { code: 'S-ST-01', name: 'Unraid Server (6.12.10)', metric: 'Array 64% · Temp 36°C', state: 'Parity OK', status: 'ok' },
  { code: 'N-DNS-01', name: 'Pi-hole', metric: '18.4% blocked today', state: 'Active', status: 'ok' },
  { code: 'M-CN-01', name: 'UniFi Controller', metric: '1 AP adopted', state: 'Running', status: 'ok' },
  { code: 'A-BE-01', name: 'Webpage Backend', metric: '12ms avg · 0.1% 5xx', state: 'Healthy', status: 'ok' },
  { code: 'S-WT-01', name: 'Watchtower', metric: 'Last check 22m ago', state: '1 update queued', status: 'warn' }
];

let alerts = [
  { id: 1, src: 'S-WT-01', msg: 'Image update available for webpage-backend (not auto-applied)', status: 'warn' },
  { id: 2, src: 'S-ST-01', msg: 'Disk 2 reached 43°C during scheduled scrub', status: 'ok' }
];

let piholePausedUntil = null;

function renderTargets() {
  const container = document.getElementById('target-rows');
  container.innerHTML = targets.map(t => {
    const isPihole = t.code === 'N-DNS-01';
    const paused = isPihole && piholePausedUntil && Date.now() < piholePausedUntil;
    const statusLabel = paused ? 'Paused' : t.state;
    const dotClass = paused ? 'warn' : t.status;

    return `
      <div class="row">
        <span class="code">${t.code}</span>
        <span>${t.name}</span>
        <span class="mono col-hide">${t.metric}</span>
        <span class="status"><span class="dot ${dotClass}"></span>${statusLabel}</span>
        <span class="mono col-hide">${t.status.toUpperCase()}</span>
      </div>
    `;
  }).join('');
}

function renderPorts() {
  const grid = document.getElementById('port-grid');
  const activePorts = { 1: 'S-ST-01', 2: 'N-GW-01', 3: 'N-AP-01', 5: 'PC-01', 8: 'NAS-BKP' };

  grid.innerHTML = Array.from({ length: 24 }, (_, idx) => {
    const portNum = idx + 1;
    const label = activePorts[portNum];
    const cls = portNum === 2 ? 'port trunk' : label ? 'port up' : 'port';
    return `<button class="${cls}" data-port="${portNum}" data-label="${label || 'Idle'}">P${portNum}</button>`;
  }).join('');

  grid.querySelectorAll('.port').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('port-detail').textContent =
        `Port ${btn.dataset.port}: ${btn.dataset.label}`;
    });
  });
}

function renderAlerts() {
  const list = document.getElementById('alert-list');
  if (!alerts.length) {
    list.innerHTML = `<div class="alert-item"><span class="mono">No active alerts</span></div>`;
    return;
  }
  list.innerHTML = alerts.map(a => `
    <div class="alert-item">
      <div><span class="code">${a.src}</span> — <span>${a.msg}</span></div>
      <span class="status"><span class="dot ${a.status}"></span>${a.status}</span>
    </div>
  `).join('');
}

function stampSync() {
  document.getElementById('last-sync').textContent =
    `Synced ${new Date().toLocaleTimeString()}`;
}

document.getElementById('btn-pihole').addEventListener('click', (e) => {
  if (piholePausedUntil && Date.now() < piholePausedUntil) {
    piholePausedUntil = null;
    e.target.classList.remove('active');
    e.target.textContent = 'Pause Pi-hole (5m)';
  } else {
    piholePausedUntil = Date.now() + 5 * 60 * 1000;
    e.target.classList.add('active');
    e.target.textContent = 'Resume Pi-hole';
  }
  renderTargets();
});

document.getElementById('btn-refresh').addEventListener('click', () => {
  renderTargets();
  stampSync();
});

document.getElementById('btn-clear-alerts').addEventListener('click', () => {
  alerts = alerts.filter(a => a.status !== 'ok');
  renderAlerts();
});

renderTargets();
renderPorts();
renderAlerts();
stampSync();