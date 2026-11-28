import { escapeHtml, setStatusBadge } from '../dom.js';

let unifiSelectedApIdx = 0;
let unifiLatestData = null;

function renderUniFiCardDetails() {
  const data = unifiLatestData;
  const aps = Array.isArray(data?.accessPoints) ? data.accessPoints : [];
  const allClients = Array.isArray(data?.wirelessClients) ? data.wirelessClients : [];

  const subtitleEl = document.getElementById('unifi-subtitle');
  if (subtitleEl) {
    if (data) {
      const onlineAps = data.onlineApCount ?? aps.filter((a) => a.state === 'online').length;
      const totalAps = data.apCount ?? aps.length;
      const clients = data.clientCount ?? data.totalClientCount ?? allClients.length;
      subtitleEl.textContent = `${data.host || 'UniFi'} • ${onlineAps}/${totalAps} APs • ${clients} wireless clients`;
    } else {
      subtitleEl.textContent = 'Wireless & Clients • Awaiting telemetry';
    }
  }

  const labelEl = document.getElementById('unifi-ap-selector-label');
  const indexEl = document.getElementById('unifi-ap-selector-index');
  const prevBtn = document.getElementById('unifi-ap-prev');
  const nextBtn = document.getElementById('unifi-ap-next');

  if (prevBtn && nextBtn && prevBtn.dataset.bound !== '1') {
    prevBtn.dataset.bound = '1';
    nextBtn.dataset.bound = '1';

    prevBtn.addEventListener('click', () => {
      if (aps.length <= 1) return;
      unifiSelectedApIdx = (unifiSelectedApIdx - 1 + aps.length) % aps.length;
      renderUniFiCardDetails();
    });

    nextBtn.addEventListener('click', () => {
      if (aps.length <= 1) return;
      unifiSelectedApIdx = (unifiSelectedApIdx + 1) % aps.length;
      renderUniFiCardDetails();
    });
  }

  const ch5gEl = document.getElementById('unifi-5g-ch');
  const cli5gEl = document.getElementById('unifi-5g-clients');
  const util5gEl = document.getElementById('unifi-5g-util');
  const ch24gEl = document.getElementById('unifi-24g-ch');
  const cli24gEl = document.getElementById('unifi-24g-clients');
  const util24gEl = document.getElementById('unifi-24g-util');
  const clientsListEl = document.getElementById('unifi-clients-list');

  if (aps.length === 0) {
    if (labelEl) labelEl.textContent = 'No APs reported';
    if (indexEl) indexEl.textContent = '0/0';
    if (prevBtn) prevBtn.disabled = true;
    if (nextBtn) nextBtn.disabled = true;
    if (ch5gEl) ch5gEl.textContent = '—';
    if (cli5gEl) cli5gEl.textContent = '—';
    if (util5gEl) util5gEl.textContent = '—';
    if (ch24gEl) ch24gEl.textContent = '—';
    if (cli24gEl) cli24gEl.textContent = '—';
    if (util24gEl) util24gEl.textContent = '—';
    if (clientsListEl) {
      clientsListEl.innerHTML = '<div class="bg-obsidian/60 border border-slateBorder/70 rounded-lg px-3 py-3 text-center font-mono text-slate-500">No wireless client telemetry yet.</div>';
    }
    return;
  }

  if (unifiSelectedApIdx >= aps.length) {
    unifiSelectedApIdx = 0;
  }

  const ap = aps[unifiSelectedApIdx];
  const stateLabel = ap.state === 'online' ? 'Online' : 'Offline';
  const apClientsCount = ap.clients ?? 0;
  const apUp = ap.uptime ? ` • Up ${ap.uptime}` : '';
  const apSat = typeof ap.satisfaction === 'number' ? ` • Exp ${ap.satisfaction}%` : '';

  if (labelEl) {
    labelEl.innerHTML = `${escapeHtml(ap.name || ap.mac || 'AP')} <span class="text-slate-400 font-normal">(${escapeHtml(ap.model || 'UAP')} • ${escapeHtml(ap.ip || '—')} • ${stateLabel} • ${apClientsCount} sta${escapeHtml(apUp)}${escapeHtml(apSat)})</span>`;
  }
  if (indexEl) {
    indexEl.textContent = `${unifiSelectedApIdx + 1}/${aps.length}`;
  }

  const hasMultiple = aps.length > 1;
  if (prevBtn) prevBtn.disabled = !hasMultiple;
  if (nextBtn) nextBtn.disabled = !hasMultiple;

  const band5g = ap.radios?.['5g'] ?? {};
  const band24g = ap.radios?.['24g'] ?? {};

  if (ch5gEl) ch5gEl.textContent = band5g.channel || '—';
  if (cli5gEl) cli5gEl.textContent = String(band5g.clients ?? 0);
  if (util5gEl) util5gEl.textContent = band5g.utilization || '—';

  if (ch24gEl) ch24gEl.textContent = band24g.channel || '—';
  if (cli24gEl) cli24gEl.textContent = String(band24g.clients ?? 0);
  if (util24gEl) util24gEl.textContent = band24g.utilization || '—';

  if (clientsListEl) {
    const apMacLower = String(ap.mac || '').toLowerCase();
    const matched = apMacLower
      ? allClients.filter((c) => String(c.apMac || '').toLowerCase() === apMacLower)
      : allClients;
    const shownClients = matched.length > 0 ? matched : (aps.length === 1 ? allClients : []);

    if (shownClients.length === 0) {
      clientsListEl.innerHTML = '<div class="bg-obsidian/60 border border-slateBorder/70 rounded-lg px-3 py-3 text-center font-mono text-slate-500">No active wireless clients on this AP.</div>';
    } else {
      clientsListEl.innerHTML = shownClients.map((c) => {
        const bandBadge = c.band === '24g' ? '2.4 GHz' : '5 GHz';
        const sigText = typeof c.signal === 'number' ? `${c.signal} dBm` : '—';
        return `
          <div class="flex items-center justify-between gap-2 bg-obsidian/70 border border-slateBorder/80 rounded-lg px-3 py-2 font-mono">
            <div class="min-w-0">
              <div class="text-slate-200 truncate">${escapeHtml(c.name)}</div>
              <div class="text-[10px] text-slate-500 truncate">${escapeHtml(c.ip)} • ${escapeHtml(bandBadge)}</div>
            </div>
            <span class="text-[11px] text-sky-400 shrink-0">${escapeHtml(sigText)}</span>
          </div>
        `;
      }).join('');
    }
  }
}

export function applyUniFiCard(unifiRes) {
  const ok = Boolean(unifiRes?.ok);
  const status = unifiRes?.status ?? 'unknown';
  const data = ok ? (unifiRes.data ?? {}) : null;
  const badgeState = ok
    ? 'online'
    : (status === 'degraded' ? 'degraded' : (status === 'unconfigured' ? 'unknown' : 'offline'));

  setStatusBadge(
    document.getElementById('unifi-docker-badge'),
    document.getElementById('unifi-container-dot'),
    document.getElementById('unifi-container-text'),
    badgeState,
    ok ? 'Running' : (status === 'unconfigured' ? 'Unconfigured' : (unifiRes?.error || 'Offline'))
  );

  setStatusBadge(
    document.getElementById('unifi-status-badge'),
    document.getElementById('unifi-status-dot'),
    document.getElementById('unifi-status-text'),
    badgeState,
    ok ? 'Online' : (status === 'unconfigured' ? 'Unconfigured' : (unifiRes?.error || 'Offline'))
  );

  const metaEl = document.getElementById('unifi-container-meta');
  if (metaEl) {
    const port = data?.port || '8443';
    if (ok) {
      const host = data?.host ? `${data.host}:${port}` : `:${port}`;
      const site = data?.site ? ` • Site: ${data.site}` : '';
      metaEl.textContent = `${host}${site}`;
    } else {
      metaEl.textContent = `:${port} • ${unifiRes?.error || 'Awaiting telemetry'}`;
    }
  }

  const apsEl = document.getElementById('unifi-aps');
  if (apsEl) {
    if (data && typeof data.onlineApCount === 'number' && typeof data.apCount === 'number') {
      apsEl.textContent = `${data.onlineApCount}/${data.apCount}`;
    } else if (data && typeof data.apCount === 'number') {
      apsEl.textContent = String(data.apCount);
    } else {
      apsEl.textContent = '—';
    }
  }

  const memEl = document.getElementById('unifi-mem');
  if (memEl) {
    memEl.textContent = data?.containerRam || '—';
  }

  const informEl = document.getElementById('unifi-inform');
  if (informEl) {
    informEl.textContent = data?.containerUptime || '—';
  }

  unifiLatestData = data;
  renderUniFiCardDetails();
}
