import { escapeHtml } from '../dom.js';

export function inspectPort(p) {
  const badge = document.getElementById('insp-badge');
  const device = document.getElementById('insp-device');
  const meta = document.getElementById('insp-meta');
  const rx = document.getElementById('insp-rx');
  const tx = document.getElementById('insp-tx');
  if (!badge || !device || !meta || !rx || !tx) return;

  badge.textContent = `PORT ${String(p.port).padStart(2, '0')}`;
  device.textContent = p.device ?? 'Unknown Device';
  rx.textContent = p.rx ?? '—';
  tx.textContent = p.tx ?? '—';

  const vlanLabel = p.vlan ?? 'VLAN 1';

  if (p.status === '1g' || Number(p.speedMbps) >= 1000) {
    badge.className = 'px-2 py-0.5 rounded font-mono text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30';
    meta.textContent = `Speed: 1000BASE-T Full • ${vlanLabel}`;
  } else if (p.status === '100m' || Number(p.speedMbps) > 0) {
    badge.className = 'px-2 py-0.5 rounded font-mono text-xs font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30';
    meta.textContent = `Speed: ${p.speedMbps || 100}BASE-TX Full • ${vlanLabel}`;
  } else {
    badge.className = 'px-2 py-0.5 rounded font-mono text-xs font-bold bg-slate-800 text-slate-400 border border-slate-700';
    meta.textContent = `Link Down • ${vlanLabel}`;
  }
}

function buildPortButton(p) {
  let ledColor = 'bg-slate-700';
  let borderColor = 'border-slate-800 bg-slate-900/60 text-slate-600 hover:border-slate-600';

  if (p.status === '1g') {
    ledColor = 'bg-emerald-400 glow-green';
    borderColor = 'border-emerald-500/40 bg-emerald-950/25 text-emerald-300 hover:border-emerald-400';
  } else if (p.status === '100m') {
    ledColor = 'bg-amber-400 glow-amber';
    borderColor = 'border-amber-500/40 bg-amber-950/25 text-amber-300 hover:border-amber-400';
  }

  const portEl = document.createElement('button');
  portEl.type = 'button';
  portEl.className = `rj45-port flex flex-col items-center justify-between p-1.5 rounded-md border ${borderColor} cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500`;
  portEl.innerHTML = `
    <div class="w-full flex items-center justify-between px-0.5 mb-1">
      <span class="w-1.5 h-1.5 rounded-full ${ledColor}"></span>
      <span class="text-[9px] font-mono leading-none">${String(p.port).padStart(2, '0')}</span>
    </div>
    <div class="w-5 h-3.5 rounded-xs bg-obsidian border border-slate-700/80 flex items-end justify-center pb-0.5">
      <div class="w-2.5 h-1 bg-slate-700 rounded-t-xs"></div>
    </div>
  `;
  portEl.addEventListener('mouseenter', () => inspectPort(p));
  portEl.addEventListener('click', () => inspectPort(p));
  return portEl;
}

export function renderSwitchPorts(ports) {
  const container = document.getElementById('switch-matrix');
  if (!container || !Array.isArray(ports) || ports.length === 0) return;

  // Arrange into pairs [odd, even] so column-major 2-row flow renders:
  // Top row:    1, 3, 5, 7 ... 23
  // Bottom row: 2, 4, 6, 8 ... 24
  const sorted = [...ports].sort((a, b) => Number(a.port) - Number(b.port));
  const odds = sorted.filter((p) => Number(p.port) % 2 === 1);
  const evens = sorted.filter((p) => Number(p.port) % 2 === 0);
  const pairCount = Math.max(odds.length, evens.length);

  container.className = 'grid grid-cols-4 sm:grid-rows-2 sm:grid-flow-col sm:grid-cols-12 gap-2';
  container.innerHTML = '';

  for (let i = 0; i < pairCount; i += 1) {
    if (odds[i]) container.appendChild(buildPortButton(odds[i]));
    if (evens[i]) container.appendChild(buildPortButton(evens[i]));
  }
}

export function applyProCurveCard(procurveRes) {
  const ok = Boolean(procurveRes?.ok && procurveRes?.data);
  const data = ok ? procurveRes.data : null;

  const subtitleEl = document.getElementById('switch-subtitle');
  if (subtitleEl) {
    if (data) {
      const host = data.host || '192.168.5.2';
      const up = data.uptime ? ` • Up ${data.uptime}` : '';
      const ver = data.snmpVersion ? ` • SNMP ${data.snmpVersion}` : '';
      subtitleEl.textContent = `${data.model || 'HP ProCurve 1810G-24'} • ${host}${up}${ver}`;
    } else {
      subtitleEl.textContent = procurveRes?.error
        ? `L2 Managed Switch • ${procurveRes.error}`
        : 'L2 Managed Switch • Awaiting telemetry';
    }
  }

  const summaryMetaEl = document.getElementById('switch-summary-meta');
  if (summaryMetaEl) {
    const active = typeof data?.activePorts === 'number' ? data.activePorts : null;
    const total = typeof data?.totalPorts === 'number' ? data.totalPorts : 24;
    const valueText = active !== null ? `${active} / ${total}` : `— / ${total}`;
    const valueClass = active > 0 ? 'text-emerald-400' : 'text-slate-400';
    summaryMetaEl.innerHTML = `ACTIVE PORTS: <strong class="${valueClass}">${escapeHtml(valueText)}</strong>`;
  }

  if (Array.isArray(data?.ports) && data.ports.length > 0) {
    renderSwitchPorts(data.ports);
  }
}
