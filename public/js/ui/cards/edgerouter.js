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
    const baseTabClass = 'tab-btn whitespace-nowrap shrink-0';
    activeTabBtn.className = erxLeaseTab === 'active'
      ? `${baseTabClass} tab-active`
      : baseTabClass;
    staticTabBtn.className = erxLeaseTab === 'static'
      ? `${baseTabClass} tab-active`
      : baseTabClass;
  }

  if (!data) {
    if (legendEl) legendEl.textContent = 'Offline';
    listEl.innerHTML = '<div class="text-center py-3 text-soft">No router lease data available.</div>';
    return;
  }

  if (erxLeaseTab === 'static') {
    if (legendEl) {
      legendEl.innerHTML = '<span class="text-teal-400">■ active</span> <span class="text-soft ml-1.5">■ sleepy</span>';
    }

    if (staticLeases.length === 0) {
      listEl.innerHTML = '<div class="text-center py-3 text-soft">No static DHCP leases configured.</div>';
      return;
    }

    listEl.innerHTML = staticLeases.map((lease) => {
      const inUse = Boolean(lease.inUse);
      const rowClass = inUse
        ? 'bg-teal-950/20 border-teal-500/30 text-bright'
        : 'bg-raised/60 border-line text-soft';
      const dotClass = inUse ? 'bg-teal-400 glow-green' : 'bg-muted';
      const ipClass = inUse ? 'text-teal-300 font-semibold' : 'text-soft';
      const stateLabel = inUse ? 'active' : 'sleepy';
      const stateClass = inUse ? 'text-teal-400' : 'text-soft';

      return `
        <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[2px] border ${rowClass}">
          <div class="flex items-center gap-2 min-w-0">
            <span class="status-dot ${dotClass}"></span>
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
    listEl.innerHTML = '<div class="text-center py-3 text-soft">No active DHCP leases.</div>';
    return;
  }

  listEl.innerHTML = activeLeases.map((lease) => {
    const label = lease.hostname || lease.mac || 'dhcp-client';
    return `
      <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[2px] border border-line bg-raised/70 text-body">
        <span class="truncate">${escapeHtml(label)}</span>
        <span class="text-[11px] text-accent shrink-0">${escapeHtml(lease.ip || '—')}</span>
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
    const hostLabel = data?.hostname ? `host: ${data.hostname} · ` : '';
    subtitleEl.textContent = edgeRes?.ok
      ? `${hostLabel}WAN: ${wanIf} · Live telemetry`
      : 'Gateway · Awaiting telemetry';
  }

  const wanIpEl = document.getElementById('erx-wan-ip');
  const upstreamGwEl = document.getElementById('erx-upstream-gw');
  const lanIp = data ? deriveLanGateway(data, data.routes ?? raw.routes) : null;
  const upstreamIp = data?.wanIpv4 ?? raw.wanIpv4;
  const wanIf = data?.wanIf ?? raw.wanIf ?? 'eth0';

  if (wanIpEl) {
    wanIpEl.textContent = lanIp ?? '—';
    wanIpEl.className = lanIp
      ? 'data-value text-bright mt-0.5'
      : 'data-value text-soft mt-0.5';
  }
  if (upstreamGwEl) {
    upstreamGwEl.textContent = `WAN GW: ${upstreamIp ?? '—'} · ${wanIf}`;
  }

  const leaseSummaryEl = document.getElementById('erx-lease-summary');
  const fwVersionEl = document.getElementById('erx-fw-version');

  if (leaseSummaryEl) {
    const activeCount = Array.isArray(data?.activeLeases)
      ? data.activeLeases.length
      : (typeof data?.dhcpLeaseCount === 'number' ? data.dhcpLeaseCount : null);
    const staticCount = Array.isArray(data?.staticLeases) ? data.staticLeases.length : 0;
    leaseSummaryEl.textContent = activeCount !== null
      ? `${activeCount} active · ${staticCount} static`
      : '—';
  }

  if (fwVersionEl) {
    const ver = formatShortVersion(data?.swVer ?? raw.swVer);
    fwVersionEl.textContent = `FW: ${ver}`;
    fwVersionEl.title = data?.swVer ?? raw.swVer ?? '';
  }

  renderEdgeRouterLeases(data);
}