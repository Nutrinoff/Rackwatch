import { escapeHtml } from '../dom.js';

let selectedPortNumber = null;
let latestPorts = [];

function getPortStateClass(p) {
  if (p.status === '1g' || Number(p.speedMbps) >= 1000) return 'port-1g';
  if (p.status === '100m' || Number(p.speedMbps) > 0) return 'port-100m';
  return 'port-down';
}

function resetInspector() {
  const badge = document.getElementById('insp-badge');
  const device = document.getElementById('insp-device');
  const meta = document.getElementById('insp-meta');
  const rx = document.getElementById('insp-rx');
  const tx = document.getElementById('insp-tx');
  if (!badge || !device || !meta || !rx || !tx) return;

  badge.textContent = 'PORT —';
  badge.className = 'font-mono text-xs font-semibold text-soft shrink-0';
  device.textContent = 'No port selected';
  meta.textContent = 'Click a port to inspect · Click again to clear';
  rx.textContent = '—';
  tx.textContent = '—';
}

function syncSelectedVisuals(container) {
  if (!container) return;
  container.querySelectorAll('[data-port]').forEach((btn) => {
    const isSelected = selectedPortNumber !== null && Number(btn.dataset.port) === selectedPortNumber;
    btn.classList.toggle('port-selected', isSelected);
    btn.setAttribute('aria-pressed', String(isSelected));
  });
}

export function inspectPort(p) {
  const badge = document.getElementById('insp-badge');
  const device = document.getElementById('insp-device');
  const meta = document.getElementById('insp-meta');
  const rx = document.getElementById('insp-rx');
  const tx = document.getElementById('insp-tx');
  if (!badge || !device || !meta || !rx || !tx) return;

  const portClass = getPortStateClass(p);
  const vlanLabel = p.vlan ?? 'VLAN 1';

  badge.textContent = `PORT ${String(p.port).padStart(2, '0')}`;
  badge.className = `font-mono text-xs font-semibold shrink-0 ${portClass}`;
  device.textContent = p.device ?? 'Unknown Device';
  rx.textContent = p.rx ?? '—';
  tx.textContent = p.tx ?? '—';

  if (portClass === 'port-1g') {
    meta.textContent = `Speed: 1000BASE-T Full · ${vlanLabel}`;
  } else if (portClass === 'port-100m') {
    meta.textContent = `Speed: ${p.speedMbps || 100}BASE-TX Full · ${vlanLabel}`;
  } else {
    meta.textContent = `Link Down · ${vlanLabel}`;
  }
}

function buildPortButton(p, container) {
  const portClass = getPortStateClass(p);
  const portNum = Number(p.port);
  const portEl = document.createElement('button');
  portEl.type = 'button';
  portEl.dataset.port = String(portNum);
  portEl.setAttribute('aria-pressed', 'false');
  portEl.className = `rj45-port ${portClass} flex flex-col items-center justify-between p-1.5 rounded-[2px] border cursor-pointer focus:outline-none focus:ring-1 focus:ring-accent`;
  portEl.innerHTML = `
    <div class="w-full flex items-center justify-between px-0.5 mb-1">
      <span class="status-dot"></span>
      <span class="text-[10px] font-mono leading-none">${String(p.port).padStart(2, '0')}</span>
    </div>
    <div class="w-5 h-3.5 rounded-[1px] bg-base border border-line flex items-end justify-center pb-0.5">
      <div class="w-2.5 h-1 bg-muted rounded-t-[1px]"></div>
    </div>
  `;

  portEl.addEventListener('click', () => {
    if (selectedPortNumber === portNum) {
      selectedPortNumber = null;
      syncSelectedVisuals(container);
      resetInspector();
    } else {
      selectedPortNumber = portNum;
      syncSelectedVisuals(container);
      inspectPort(p);
    }
  });

  return portEl;
}

export function renderSwitchPorts(ports) {
  const container = document.getElementById('switch-matrix');
  if (!container || !Array.isArray(ports) || ports.length === 0) return;

  latestPorts = ports;

  // Arrange into pairs [odd, even] so column-major 2-row flow renders:
  // Top row:    1, 3, 5, 7 ... 23
  // Bottom row: 2, 4, 6, 8 ... 24
  const sorted = [...ports].sort((a, b) => Number(a.port) - Number(b.port));
  const odds = sorted.filter((p) => Number(p.port) % 2 === 1);
  const evens = sorted.filter((p) => Number(p.port) % 2 === 0);
  const pairCount = Math.max(odds.length, evens.length);

  container.className = 'grid grid-cols-4 sm:grid-rows-2 sm:grid-flow-col sm:grid-cols-12 gap-1.5';
  container.innerHTML = '';

  for (let i = 0; i < pairCount; i += 1) {
    if (odds[i]) container.appendChild(buildPortButton(odds[i], container));
    if (evens[i]) container.appendChild(buildPortButton(evens[i], container));
  }

  syncSelectedVisuals(container);

  if (selectedPortNumber !== null) {
    const activePort = latestPorts.find((item) => Number(item.port) === selectedPortNumber);
    if (activePort) {
      inspectPort(activePort);
    } else {
      selectedPortNumber = null;
      resetInspector();
    }
  }
}

export function applyProCurveCard(procurveRes) {
  const ok = Boolean(procurveRes?.ok && procurveRes?.data);
  const data = ok ? procurveRes.data : null;

  const subtitleEl = document.getElementById('switch-subtitle');
  if (subtitleEl) {
    if (data) {
      const host = data.host || '192.168.5.2';
      const up = data.uptime ? ` · Up ${data.uptime}` : '';
      const ver = data.snmpVersion ? ` · SNMP ${data.snmpVersion}` : '';
      subtitleEl.textContent = `${data.model || 'HP ProCurve 1810G-24'} · ${host}${up}${ver}`;
    } else {
      subtitleEl.textContent = procurveRes?.error
        ? `L2 Managed Switch · ${procurveRes.error}`
        : 'L2 Managed Switch · Awaiting telemetry';
    }
  }

  const summaryMetaEl = document.getElementById('switch-summary-meta');
  if (summaryMetaEl) {
    const active = typeof data?.activePorts === 'number' ? data.activePorts : null;
    const total = typeof data?.totalPorts === 'number' ? data.totalPorts : 24;
    const valueText = active !== null ? `${active} / ${total}` : `— / ${total}`;
    const valueClass = active > 0 ? 'port-1g' : 'text-soft';
    summaryMetaEl.innerHTML = `ACTIVE PORTS: <strong class="${valueClass}">${escapeHtml(valueText)}</strong>`;
  }

  if (Array.isArray(data?.ports) && data.ports.length > 0) {
    renderSwitchPorts(data.ports);
  }
}