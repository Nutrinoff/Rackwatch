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

  const piholeRes = targets.pihole;
  const diagMessages = piholeRes?.ok && Array.isArray(piholeRes.data?.diagnosisMessages)
    ? piholeRes.data.diagnosisMessages
    : [];

  const activeDiagIds = new Set();

  for (const msg of diagMessages) {
    const diagAlertId = `pihole-diag-${msg.id}`;
    activeDiagIds.add(diagAlertId);

    if (state.dismissedIds.has(diagAlertId)) continue;

    const entry = {
      id: diagAlertId,
      severity: msg.type === 'error' ? 'error' : msg.type === 'info' ? 'info' : 'warning',
      source: piholeRes.id || 'N-DNS-01',
      message: msg.message,
      time: msg.time || fallbackTime,
    };

    const idx = nextAlerts.findIndex((a) => a.id === diagAlertId);
    if (idx >= 0) {
      nextAlerts[idx] = entry;
    } else {
      nextAlerts.unshift(entry);
    }
  }

  for (let i = nextAlerts.length - 1; i >= 0; i -= 1) {
    const id = nextAlerts[i].id;
    if (id.startsWith('pihole-diag-') && !activeDiagIds.has(id)) {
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
        b.className = b.dataset.filter === state.filter
          ? 'alert-filter-btn px-2.5 py-1 rounded-md bg-slate-800 text-white transition'
          : 'alert-filter-btn px-2.5 py-1 rounded-md text-slate-400 hover:text-white transition';
      });
      syncAlerts();
    });
  });

  document.getElementById('ack-all-btn')?.addEventListener('click', () => {
    state.alerts.forEach((a) => state.dismissedIds.add(a.id));
    state.alerts = [];
    syncAlerts();
    showToast('All alerts acknowledged.', 'success');
  });

  document.getElementById('pihole-toggle-btn')?.addEventListener('click', togglePiholeBlocking);
  document.getElementById('flush-cache-btn')?.addEventListener('click', flushBackendCache);

  const unifiRestartBtn = document.getElementById('unifi-restart-btn');
  unifiRestartBtn?.addEventListener('click', () => {
    restartContainer(unifiRestartBtn.dataset.container || 'UniFi Controller', 'unifi-restart-btn');
  });

  const backendRestartBtn = document.getElementById('backend-restart-btn');
  backendRestartBtn?.addEventListener('click', () => {
    restartContainer(backendRestartBtn.dataset.container || 'HeroesVault Backend', 'backend-restart-btn');
  });

  document.getElementById('watchtower-scan-btn')?.addEventListener('click', triggerWatchtowerScan);
}

// Boot sequence
refreshIcons();
syncAlerts();
bindEvents();
setLivePolling(true, { notify: false });
pollOnce({ notify: false });