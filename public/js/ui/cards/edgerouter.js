import { escapeHtml, setStatusBadge } from '../dom.js';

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
    const baseTabClass = 'px-2 py-0.5 rounded-md text-[11px] font-mono whitespace-nowrap shrink-0 transition';
    activeTabBtn.className = erxLeaseTab === 'active'
      ? `${baseTabClass} bg-slate-800 text-white`
      : `${baseTabClass} text-slate-400 hover:text-white`;
    staticTabBtn.className = erxLeaseTab === 'static'
      ? `${baseTabClass} bg-slate-800 text-white`
      : `${baseTabClass} text-slate-400 hover:text-white`;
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
      const dotClass = inUse ? 'bg-emerald-400 glow-green' : 'bg-slate-600';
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

export function applyEdgeRouterCard(edgeRes) {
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
