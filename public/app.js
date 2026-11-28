import { DASHBOARD_CONFIG } from './js/config.js';
import { collectTelemetry } from './js/telemetry.js';
import {
  renderSwitchPorts,
  renderAlerts,
  drawSparkline,
  applyTelemetryToDom,
  setPollingIndicator,
  showToast,
  refreshIcons,
} from './js/ui.js';
import {
  togglePiholeBlocking,
  restartContainer,
  flushBackendCache,
  triggerWatchtowerScan,
} from './js/actions.js';

const state = {
  alerts: [],
  dismissedIds: new Set(),
  filter: 'all',
  rxHistory: [],
  txHistory: [],
  livePolling: true,
  pollInterval: null,
  isSyncing: false,
};

async function loadAppVersion() {
  const badge = document.getElementById('app-version-badge');
  if (!badge) return;

  try {
    const res = await fetch('./version.json', { cache: 'no-store' });
    if (!res.ok) return;
    const info = await res.json();
    if (info?.version) {
      badge.textContent = `v${info.version}`;
    }
  } catch {
    // Keep placeholder if version.json is missing or unreachable
  }
}

function syncAlerts() {
  renderAlerts(state.alerts, state.filter, (id) => {
    state.dismissedIds.add(id);
    state.alerts = state.alerts.filter((a) => a.id !== id);
    syncAlerts();
  });
}

function syncAdapterAlerts(snapshot) {
  const targets = snapshot?.targets ?? {};
  const fallbackTime = snapshot?.syncedAt
    ? new Date(snapshot.syncedAt).toTimeString().slice(0, 8)
    : new Date().toTimeString().slice(0, 8);

  const nextAlerts = [...state.alerts];

  for (const [key, res] of Object.entries(targets)) {
    if (!res || res.status === 'unconfigured') continue;

    const adapterAlertId = `adapter-${key}`;
    const existingIdx = nextAlerts.findIndex((a) => a.id === adapterAlertId);

    if (!res.ok && res.error) {
      if (!state.dismissedIds.has(adapterAlertId)) {
        const entry = {
          id: adapterAlertId,
          severity: res.status === 'degraded' ? 'warning' : 'error',
          source: res.id || key,
          message: `${res.name || key}: ${res.error}`,
          time: fallbackTime,
        };

        if (existingIdx >= 0) {
          nextAlerts[existingIdx] = entry;
        } else {
          nextAlerts.unshift(entry);
        }
      }
    } else if (res.ok) {
      state.dismissedIds.delete(adapterAlertId);
      if (existingIdx >= 0) {
        nextAlerts.splice(existingIdx, 1);
      }
    }
  }

  const activeDeviceAlertIds = new Set();

  for (const [key, res] of Object.entries(targets)) {
    if (!res || !res.ok || !res.data) continue;

    const rawMessages = [
      ...(Array.isArray(res.data.diagnosisMessages) ? res.data.diagnosisMessages : []),
      ...(Array.isArray(res.data.deviceAlerts) ? res.data.deviceAlerts : []),
    ];

    for (const msg of rawMessages) {
      const alertId = `device-${key}-${msg.id}`;
      activeDeviceAlertIds.add(alertId);

      if (state.dismissedIds.has(alertId)) continue;

      const rawSeverity = msg.severity ?? msg.type ?? 'warning';
      const severity = rawSeverity === 'error' ? 'error' : rawSeverity === 'info' ? 'info' : 'warning';

      const entry = {
        id: alertId,
        severity,
        source: res.id || key,
        message: msg.message,
        time: msg.time || fallbackTime,
      };

      const idx = nextAlerts.findIndex((a) => a.id === alertId);
      if (idx >= 0) {
        nextAlerts[idx] = entry;
      } else {
        nextAlerts.unshift(entry);
      }
    }
  }

  for (let i = nextAlerts.length - 1; i >= 0; i -= 1) {
    const id = nextAlerts[i].id;
    if (id.startsWith('device-') && !activeDeviceAlertIds.has(id)) {
      state.dismissedIds.delete(id);
      nextAlerts.splice(i, 1);
    }
  }

  state.alerts = nextAlerts;
  syncAlerts();
}

async function pollOnce({ notify = false } = {}) {
  if (state.isSyncing) return;
  state.isSyncing = true;

  const icon = document.getElementById('refresh-icon');
  if (icon) icon.classList.add('animate-spin');

  try {
    const snapshot = await collectTelemetry();
    const targets = snapshot?.targets ?? {};

    const rxVal = targets.edgerouter?.data?.rxMbps;
    const txVal = targets.edgerouter?.data?.txMbps;
    if (typeof rxVal === 'number' && typeof txVal === 'number') {
      state.rxHistory = [...state.rxHistory.slice(-11), rxVal];
      state.txHistory = [...state.txHistory.slice(-11), txVal];
      drawSparkline(state.rxHistory, state.txHistory);
    }

    if (Array.isArray(targets.procurve?.data?.ports)) {
      renderSwitchPorts(targets.procurve.data.ports);
    }

    applyTelemetryToDom(snapshot, {
      rxHistory: state.rxHistory,
      txHistory: state.txHistory,
    });

    syncAdapterAlerts(snapshot);

    if (notify) {
      const okCount = Object.values(targets).filter((t) => t?.ok).length;
      const totalCount = Object.keys(targets).length;
      showToast(`Telemetry synced (${okCount}/${totalCount} targets online).`, 'info');
    }
  } catch (err) {
    console.error('Telemetry poll failed:', err);
    if (notify) {
      showToast('Telemetry sync failed. Check console for details.', 'error');
    }
  } finally {
    state.isSyncing = false;
    if (icon) icon.classList.remove('animate-spin');
  }
}

function setLivePolling(enabled, { notify = false } = {}) {
  state.livePolling = enabled;
  clearInterval(state.pollInterval);
  state.pollInterval = null;

  const intervalMs = DASHBOARD_CONFIG?.pollIntervalMs ?? 3000;
  setPollingIndicator(state.livePolling, intervalMs);

  if (state.livePolling) {
    state.pollInterval = setInterval(() => {
      pollOnce({ notify: false });
    }, intervalMs);
    if (notify) {
      showToast(`Live telemetry polling enabled (${Math.round(intervalMs / 1000)}s).`, 'info');
    }
  } else if (notify) {
    showToast('Live telemetry polling paused.', 'info');
  }
}

function acknowledgeAllAlerts() {
  state.alerts.forEach((a) => state.dismissedIds.add(a.id));
  state.alerts = [];
  syncAlerts();
  showToast('All alerts acknowledged.', 'success');
}

function toggleQuickActionsMenu(forceOpen) {
  const dropdown = document.getElementById('quick-actions-dropdown');
  const btn = document.getElementById('quick-actions-btn');
  if (!dropdown || !btn) return;
  const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : dropdown.classList.contains('hidden');
  dropdown.classList.toggle('hidden', !shouldOpen);
  btn.setAttribute('aria-expanded', String(shouldOpen));
}

function jumpToErrorPanel() {
  const section = document.getElementById('error-panel-section');
  if (section) {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function bindEvents() {
  document.getElementById('live-toggle-btn')?.addEventListener('click', () => {
    setLivePolling(!state.livePolling, { notify: true });
  });

  document.querySelectorAll('[data-action="refresh"]').forEach((el) => {
    el.addEventListener('click', () => {
      pollOnce({ notify: true });
    });
  });

  document.querySelectorAll('.alert-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filter = btn.dataset.filter;
      document.querySelectorAll('.alert-filter-btn').forEach((b) => {
        b.classList.toggle('filter-active', b.dataset.filter === state.filter);
      });
      syncAlerts();
    });
  });

  document.getElementById('ack-all-btn')?.addEventListener('click', acknowledgeAllAlerts);

  document.getElementById('pihole-toggle-btn')?.addEventListener('click', () => togglePiholeBlocking());
  document.getElementById('flush-cache-btn')?.addEventListener('click', flushBackendCache);

  const unifiRestartBtn = document.getElementById('unifi-restart-btn');
  unifiRestartBtn?.addEventListener('click', () => {
    restartContainer(unifiRestartBtn.dataset.container || 'UniFi Controller', 'unifi-restart-btn');
  });

  const backendRestartBtn = document.getElementById('backend-restart-btn');
  backendRestartBtn?.addEventListener('click', () => {
    restartContainer(backendRestartBtn.dataset.container || 'HeroesVault Backend', 'backend-restart-btn');
  });

  const jellyfinRestartBtn = document.getElementById('jellyfin-restart-btn');
  jellyfinRestartBtn?.addEventListener('click', () => {
    restartContainer(jellyfinRestartBtn.dataset.container || 'Jellyfin', 'jellyfin-restart-btn');
  });

  document.getElementById('watchtower-scan-btn')?.addEventListener('click', triggerWatchtowerScan);

  const quickActionsMenu = document.getElementById('quick-actions-menu');
  const quickActionsBtn = document.getElementById('quick-actions-btn');
  quickActionsBtn?.addEventListener('click', () => toggleQuickActionsMenu());

  document.addEventListener('click', (event) => {
    if (quickActionsMenu && !quickActionsMenu.contains(event.target)) {
      toggleQuickActionsMenu(false);
    }
  });

  const quickActionHandlers = {
    'pihole-toggle': () => togglePiholeBlocking(),
    'flush-cache': flushBackendCache,
    'watchtower-scan': triggerWatchtowerScan,
    'restart-unifi': () => restartContainer('UniFi Controller', 'unifi-restart-btn'),
    'sync-now': () => pollOnce({ notify: true }),
    'ack-alerts': acknowledgeAllAlerts,
    'jump-errors': jumpToErrorPanel,
  };

  document.querySelectorAll('[data-quick-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const handler = quickActionHandlers[btn.dataset.quickAction];
      if (handler) handler();
      toggleQuickActionsMenu(false);
    });
  });
}

// Boot sequence
refreshIcons();
loadAppVersion();
syncAlerts();
bindEvents();
setLivePolling(true, { notify: false });
pollOnce({ notify: false });