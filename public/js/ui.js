export function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  let colors = 'bg-slateCard border-slate-700 text-slate-200';
  let icon = 'info';

  if (type === 'success') {
    colors = 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200';
    icon = 'check-circle-2';
  } else if (type === 'warning' || type === 'error') {
    colors = 'bg-rose-950/90 border-rose-500/40 text-rose-200';
    icon = 'alert-octagon';
  }

  toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-lg border shadow-2xl text-xs font-medium backdrop-blur-md transition-all duration-300 translate-y-2 opacity-0 ${colors}`;
  toast.innerHTML = `<i data-lucide="${icon}" class="w-4 h-4 shrink-0"></i><span>${escapeHtml(message)}</span>`;

  container.appendChild(toast);
  refreshIcons();

  requestAnimationFrame(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
  });

  setTimeout(() => {
    toast.classList.add('translate-y-2', 'opacity-0');
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

export function setStatusBadge(badgeEl, dotEl, textEl, state, label) {
  if (!badgeEl || !textEl) return;

  const styles = {
    unknown: {
      badge: 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-slate-800/90 text-slate-400 border border-slate-700',
      dot: 'w-2 h-2 rounded-full bg-slate-500',
      text: label ?? 'Unknown',
    },
    online: {
      badge: 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
      dot: 'w-2 h-2 rounded-full bg-emerald-400 glow-green',
      text: label ?? 'Online',
    },
    degraded: {
      badge: 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30',
      dot: 'w-2 h-2 rounded-full bg-amber-400 glow-amber',
      text: label ?? 'Degraded',
    },
    offline: {
      badge: 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-rose-500/15 text-rose-400 border border-rose-500/30',
      dot: 'w-2 h-2 rounded-full bg-rose-400 glow-red',
      text: label ?? 'Offline',
    },
  };

  const cfg = styles[state] ?? styles.unknown;
  badgeEl.className = cfg.badge;
  if (dotEl) dotEl.className = cfg.dot;
  textEl.textContent = cfg.text;
}

function setHeaderPill(pillKey, targetResult) {
  const pill = document.getElementById(`pill-${pillKey}`);
  if (!pill) return;

  const dot = pill.querySelector('[data-dot]');
  const ok = Boolean(targetResult?.ok);
  const status = targetResult?.status ?? 'unknown';

  if (ok) {
    pill.className = 'inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
    if (dot) dot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-400 glow-green';
  } else if (status === 'degraded') {
    pill.className = 'inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30';
    if (dot) dot.className = 'w-1.5 h-1.5 rounded-full bg-amber-400 glow-amber';
  } else if (status === 'offline' || status === 'error') {
    pill.className = 'inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 border border-rose-500/30';
    if (dot) dot.className = 'w-1.5 h-1.5 rounded-full bg-rose-400 glow-red';
  } else {
    pill.className = 'inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-800/90 text-slate-400 border border-slate-700';
    if (dot) dot.className = 'w-1.5 h-1.5 rounded-full bg-slate-500';
  }
}

export function setPollingIndicator(enabled, intervalMs = 3000) {
  const btn = document.getElementById('live-toggle-btn');
  const pulse = document.getElementById('live-pulse');
  const text = document.getElementById('live-toggle-text');
  const intervalEl = document.getElementById('footer-poll-interval');
  const runtimeEl = document.getElementById('footer-runtime-state');

  if (intervalEl) intervalEl.textContent = `${intervalMs}ms`;

  if (enabled) {
    if (btn) btn.className = 'flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium hover:bg-emerald-500/20 transition';
    if (pulse) pulse.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-ping';
    if (text) text.textContent = `Live (${Math.max(1, Math.round(intervalMs / 1000))}s)`;
    if (runtimeEl) {
      runtimeEl.textContent = 'Polling';
      runtimeEl.className = 'text-emerald-400';
    }
  } else {
    if (btn) btn.className = 'flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slateCard border border-slate-700 text-slate-400 text-xs font-medium hover:text-white transition';
    if (pulse) pulse.className = 'w-2 h-2 rounded-full bg-slate-500';
    if (text) text.textContent = 'Paused';
    if (runtimeEl) {
      runtimeEl.textContent = 'Paused';
      runtimeEl.className = 'text-slate-400';
    }
  }
}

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

export function renderAlerts(alerts, filter, onDismiss) {
  const container = document.getElementById('alerts-feed');
  const countBadge = document.getElementById('alert-count-badge');
  if (!container || !countBadge) return;

  const filtered = filter === 'all'
    ? alerts
    : alerts.filter((a) => a.severity === filter);

  countBadge.textContent = `${alerts.length} Active`;
  countBadge.className = alerts.length > 0
    ? 'px-2 py-0.5 rounded-full text-xs font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30'
    : 'px-2 py-0.5 rounded-full text-xs font-mono bg-slate-800 text-slate-300 border border-slate-700';

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="text-center py-8 text-slate-500 font-mono text-xs border border-dashed border-slateBorder rounded-lg">
        No ${filter === 'all' ? '' : `${escapeHtml(filter)} `}active alerts.
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map((alert) => {
    let badgeStyle = 'bg-sky-500/10 text-sky-400 border-sky-500/20';
    let icon = 'info';
    let rowBorder = 'border-slateBorder/80';

    if (alert.severity === 'error') {
      badgeStyle = 'bg-rose-500/15 text-rose-400 border-rose-500/30';
      icon = 'alert-octagon';
      rowBorder = 'border-rose-500/30 bg-rose-950/10';
    } else if (alert.severity === 'warning') {
      badgeStyle = 'bg-amber-500/15 text-amber-400 border-amber-500/30';
      icon = 'alert-triangle';
      rowBorder = 'border-amber-500/25 bg-amber-950/10';
    }

    return `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-obsidian/70 border ${rowBorder} rounded-lg px-3.5 py-2.5 text-xs">
        <div class="flex items-start sm:items-center gap-3">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono uppercase text-[10px] font-semibold border ${badgeStyle} shrink-0">
            <i data-lucide="${icon}" class="w-3 h-3"></i>
            ${escapeHtml(alert.severity)}
          </span>
          <span class="font-mono font-semibold text-slate-300 shrink-0">[${escapeHtml(alert.source)}]</span>
          <span class="text-slate-300">${escapeHtml(alert.message)}</span>
        </div>
        <div class="flex items-center gap-3 self-end sm:self-center shrink-0">
          <span class="font-mono text-[11px] text-slate-500">${escapeHtml(alert.time)}</span>
          <button type="button" data-dismiss-id="${escapeHtml(alert.id)}" class="text-slate-500 hover:text-slate-200 transition" title="Dismiss">
            <i data-lucide="x" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('[data-dismiss-id]').forEach((btn) => {
    btn.addEventListener('click', () => onDismiss(btn.dataset.dismissId));
  });

  refreshIcons();
}

export function drawSparkline(rxHistory, txHistory) {
  const rxLine = document.getElementById('rx-line');
  const rxArea = document.getElementById('rx-area');
  const txLine = document.getElementById('tx-line');
  if (!rxLine || !rxArea || !txLine) return;

  if (!Array.isArray(rxHistory) || rxHistory.length < 2) {
    rxLine.setAttribute('d', '');
    rxArea.setAttribute('d', '');
    txLine.setAttribute('d', '');
    return;
  }

  const width = 300;
  const height = 48;
  const maxVal = Math.max(100, ...rxHistory, ...(txHistory ?? []));

  const toPoints = (arr) => arr.map((val, idx) => {
    const x = (idx / (arr.length - 1)) * width;
    const y = height - (Math.min(Math.max(val, 0), maxVal) / maxVal) * (height - 6) - 3;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const rxPts = toPoints(rxHistory);
  const txPts = toPoints(txHistory ?? []);

  rxLine.setAttribute('d', `M ${rxPts.join(' L ')}`);
  rxArea.setAttribute('d', `M 0,${height} L ${rxPts.join(' L ')} L ${width},${height} Z`);
  if (txPts.length >= 2) {
    txLine.setAttribute('d', `M ${txPts.join(' L ')}`);
  }
}

let erxLeaseTab = 'active';
let latestEdgeData = null;

function renderEdgeRouterLeases(data) {
  const listEl = document.getElementById('erx-leases-list');
  const activeCountEl = document.getElementById('erx-active-count');
  const staticCountEl = document.getElementById('erx-static-count');
  const legendEl = document.getElementById('erx-lease-legend');
  const activeTabBtn = document.getElementById('erx-tab-active');
  const staticTabBtn = document.getElementById('erx-tab-static');

  if (!listEl) return;

  const activeLeases = Array.isArray(data?.activeLeases) ? data.activeLeases : [];
  const staticLeases = Array.isArray(data?.staticLeases) ? data.staticLeases : [];

  if (activeCountEl) activeCountEl.textContent = String(activeLeases.length);
  if (staticCountEl) staticCountEl.textContent = String(staticLeases.length);

  if (activeTabBtn && staticTabBtn) {
    activeTabBtn.className = erxLeaseTab === 'active'
      ? 'px-2.5 py-1 rounded-md bg-slate-800 text-white transition'
      : 'px-2.5 py-1 rounded-md text-slate-400 hover:text-white transition';
    staticTabBtn.className = erxLeaseTab === 'static'
      ? 'px-2.5 py-1 rounded-md bg-slate-800 text-white transition'
      : 'px-2.5 py-1 rounded-md text-slate-400 hover:text-white transition';
  }

  if (!data) {
    if (legendEl) legendEl.textContent = 'Offline';
    listEl.innerHTML = '<div class="text-center py-3 text-slate-500">No router lease data available.</div>';
    return;
  }

  if (erxLeaseTab === 'static') {
    if (legendEl) {
      legendEl.innerHTML = '<span class="text-emerald-400">● active</span> <span class="text-slate-600 ml-1">● sleepy</span>';
    }

    if (staticLeases.length === 0) {
      listEl.innerHTML = '<div class="text-center py-3 text-slate-500">No static DHCP leases configured.</div>';
      return;
    }

    listEl.innerHTML = staticLeases.map((lease) => {
      const inUse = Boolean(lease.inUse);
      const rowClass = inUse
        ? 'bg-emerald-950/20 border-emerald-500/30 text-slate-200'
        : 'bg-slate-900/45 border-slate-800/90 text-slate-500';
      const dotClass = inUse
        ? 'bg-emerald-400 glow-green'
        : 'bg-slate-600';
      const ipClass = inUse ? 'text-emerald-300 font-semibold' : 'text-slate-500';
      const stateLabel = inUse ? 'active' : 'sleepy';
      const stateClass = inUse ? 'text-emerald-400' : 'text-slate-600';

      return `
        <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border ${rowClass}">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}"></span>
            <span class="truncate">${escapeHtml(lease.name || lease.mac || 'static-host')}</span>
          </div>
          <div class="flex items-center gap-2.5 shrink-0 text-[11px]">
            <span class="${ipClass}">${escapeHtml(lease.ip || '—')}</span>
            <span class="${stateClass}">${stateLabel}</span>
          </div>
        </div>
      `;
    }).join('');
    return;
  }

  if (legendEl) legendEl.textContent = 'Dynamic DHCP';

  if (activeLeases.length === 0) {
    listEl.innerHTML = '<div class="text-center py-3 text-slate-500">No active DHCP leases.</div>';
    return;
  }

  listEl.innerHTML = activeLeases.map((lease) => {
    const label = lease.hostname || lease.mac || 'dhcp-client';
    return `
      <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-slate-800/90 bg-slate-900/60 text-slate-300">
        <span class="truncate">${escapeHtml(label)}</span>
        <span class="text-[11px] text-sky-400 shrink-0">${escapeHtml(lease.ip || '—')}</span>
      </div>
    `;
  }).join('');
}

export function initEdgeRouterLeaseTabs() {
  const activeBtn = document.getElementById('erx-tab-active');
  const staticBtn = document.getElementById('erx-tab-static');
  if (!activeBtn || !staticBtn || activeBtn.dataset.bound === '1') return;

  activeBtn.dataset.bound = '1';
  staticBtn.dataset.bound = '1';

  activeBtn.addEventListener('click', () => {
    erxLeaseTab = 'active';
    renderEdgeRouterLeases(latestEdgeData);
  });

  staticBtn.addEventListener('click', () => {
    erxLeaseTab = 'static';
    renderEdgeRouterLeases(latestEdgeData);
  });
}

function deriveLanGateway(data, routesList) {
  if (data?.lanGateway) return data.lanGateway;
  if (Array.isArray(routesList)) {
    const lanRoute = routesList.find(
      (r) => typeof r?.pfx === 'string' && r.pfx.startsWith('192.168.5.') && r.nh?.some((n) => n?.intf === 'switch0')
    );
    if (lanRoute) {
      const base = lanRoute.pfx.split('/')[0].split('.');
      if (base.length === 4) {
        base[3] = '1';
        return base.join('.');
      }
    }
  }
  return '192.168.5.1';
}

function formatShortVersion(swVer) {
  if (!swVer || typeof swVer !== 'string') return '—';
  const match = swVer.match(/v\d+\.\d+\.\d+(?:-hotfix\.\d+)?/i);
  return match ? match[0] : swVer;
}

function applyEdgeRouterCard(edgeRes) {
  initEdgeRouterLeaseTabs();

  setStatusBadge(
    document.getElementById('erx-status-badge'),
    document.getElementById('erx-status-dot'),
    document.getElementById('erx-status-text'),
    edgeRes?.ok ? 'online' : (edgeRes?.status === 'degraded' ? 'degraded' : 'offline'),
    edgeRes?.ok ? 'Online' : (edgeRes?.error || 'Offline')
  );

  const data = edgeRes?.ok ? (edgeRes.data ?? {}) : null;
  latestEdgeData = data;
  const raw = data?.raw ?? {};

  const subtitleEl = document.getElementById('erx-subtitle');
  if (subtitleEl) {
    const wanIf = data?.wanIf ?? raw.wanIf ?? 'eth0';
    const hostLabel = data?.hostname ? `host: ${data.hostname} • ` : '';
    subtitleEl.textContent = edgeRes?.ok
      ? `${hostLabel}WAN: ${wanIf} • Live telemetry`
      : 'Gateway • Awaiting telemetry';
  }

  const wanIpEl = document.getElementById('erx-wan-ip');
  const upstreamGwEl = document.getElementById('erx-upstream-gw');
  const lanIp = data ? deriveLanGateway(data, data.routes ?? raw.routes) : null;
  const upstreamIp = data?.wanIpv4 ?? raw.wanIpv4;
  const wanIf = data?.wanIf ?? raw.wanIf ?? 'eth0';

  if (wanIpEl) {
    wanIpEl.textContent = lanIp ?? '—';
    wanIpEl.className = lanIp
      ? 'font-mono text-sm font-semibold text-white mt-0.5'
      : 'font-mono text-sm font-semibold text-slate-300 mt-0.5';
  }
  if (upstreamGwEl) {
    upstreamGwEl.textContent = `WAN GW: ${upstreamIp ?? '—'} • ${wanIf}`;
  }

  const leaseSummaryEl = document.getElementById('erx-lease-summary');
  const fwVersionEl = document.getElementById('erx-fw-version');

  if (leaseSummaryEl) {
    const activeCount = Array.isArray(data?.activeLeases)
      ? data.activeLeases.length
      : (typeof data?.dhcpLeaseCount === 'number' ? data.dhcpLeaseCount : null);
    const staticCount = Array.isArray(data?.staticLeases) ? data.staticLeases.length : 0;
    leaseSummaryEl.textContent = activeCount !== null
      ? `${activeCount} active • ${staticCount} static`
      : '—';
  }

  if (fwVersionEl) {
    const ver = formatShortVersion(data?.swVer ?? raw.swVer);
    fwVersionEl.textContent = `FW: ${ver}`;
    fwVersionEl.title = data?.swVer ?? raw.swVer ?? '';
  }

  renderEdgeRouterLeases(data);
}

function applyProCurveCard(procurveRes) {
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

export function applyTelemetryToDom(snapshot) {
  const targets = snapshot?.targets ?? {};
  const syncLabel = document.getElementById('last-sync-label');
  if (syncLabel && snapshot?.syncedAt) {
    const timeStr = new Date(snapshot.syncedAt).toTimeString().slice(0, 8);
    syncLabel.textContent = `Last synced: ${timeStr}`;
  }

  // Header pills
  setHeaderPill('edgerouter', targets.edgerouter);
  setHeaderPill('procurve', targets.procurve);
  setHeaderPill('unifi', targets.unifi);
  setHeaderPill('unraid', targets.unraid);
  setHeaderPill('pihole', targets.pihole);

  const anyContainerOnline = ['pihole', 'unifi', 'heroesvaultBackend', 'watchtower']
    .some((k) => targets[k]?.ok);
  setHeaderPill('docker', {
    ok: anyContainerOnline,
    status: anyContainerOnline ? 'online' : 'offline',
  });

  // EdgeRouter card
  applyEdgeRouterCard(targets.edgerouter);

  // ProCurve switch card & 24-port matrix
  applyProCurveCard(targets.procurve);

  // Pi-hole card
  const pihole = targets.pihole;
  setStatusBadge(
    document.getElementById('pihole-status-badge'),
    document.getElementById('pihole-dot'),
    document.getElementById('pihole-status-text'),
    pihole?.ok ? 'online' : (pihole?.status === 'degraded' ? 'degraded' : 'offline'),
    pihole?.ok ? (pihole.data?.blocking === false ? 'Paused' : 'Online') : (pihole?.error || 'Offline')
  );

  if (pihole?.ok && pihole.data) {
    const qEl = document.getElementById('pihole-queries');
    const bEl = document.getElementById('pihole-blocked-pct');
    const gEl = document.getElementById('pihole-gravity');

    if (qEl && typeof pihole.data.queries === 'number') {
      qEl.textContent = pihole.data.queries.toLocaleString();
    }
    if (bEl && pihole.data.blockedPct !== undefined) {
      bEl.textContent = `${pihole.data.blockedPct}%`;
    }
    if (gEl && pihole.data.gravityDomains !== undefined) {
      gEl.textContent = `${Number(pihole.data.gravityDomains).toLocaleString()} domains`;
    }
  }
}