import { DASHBOARD_CONFIG } from './config.js';
import { showToast, refreshIcons } from './ui.js';

let piholeDisabled = false;
let piholeTimerInterval = null;
let piholeSecondsLeft = 300;

function stopPiholeTimer() {
  clearInterval(piholeTimerInterval);
  piholeTimerInterval = null;
}

function applyPiholeButtonUi(disabled, secondsLeft = 300) {
  const menuLabel = document.getElementById('menu-pihole-label');
  const mins = Math.floor(Math.max(0, secondsLeft) / 60);
  const secs = String(Math.max(0, secondsLeft) % 60).padStart(2, '0');

  if (menuLabel) {
    menuLabel.textContent = disabled
      ? `Resume Pi-hole (${mins}:${secs})`
      : 'Pause Pi-hole (5m)';
  }

  const badge = document.getElementById('pihole-status-badge');
  const dot = document.getElementById('pihole-dot');
  const statusText = document.getElementById('pihole-status-text');
  const btn = document.getElementById('pihole-toggle-btn');
  const btnLabel = document.getElementById('pihole-btn-label');

  if (!badge || !dot || !statusText || !btn || !btnLabel) return;

  if (disabled) {
    badge.className = 'status-badge text-orange-400';
    dot.className = 'status-dot bg-orange-400 glow-amber';
    statusText.textContent = 'Paused';
    btn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] font-mono text-[11px] border border-teal-500/30 bg-teal-500/10 text-teal-300 hover:bg-teal-500/20 transition';
    btnLabel.textContent = `Resume (${mins}:${secs})`;
  } else {
    badge.className = 'status-badge text-teal-400';
    dot.className = 'status-dot bg-teal-400 glow-green';
    statusText.textContent = 'Blocking';
    btn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[3px] font-mono text-[11px] border border-line bg-raised text-body hover:text-bright hover:border-muted transition';
    btnLabel.textContent = 'Pause 5m';
  }
}

export async function togglePiholeBlocking(fetcher = fetch) {
  const nextDisabled = !piholeDisabled;
  const piholeCfg = DASHBOARD_CONFIG?.targets?.pihole;
  const blockingEndpoint = piholeCfg?.blockingEndpoint || '/api/pihole/blocking';

  if (blockingEndpoint) {
    try {
      const body = nextDisabled
        ? JSON.stringify({ blocking: false, timer: 300 })
        : JSON.stringify({ blocking: true });

      const res = await fetcher(blockingEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });

      if (!res.ok) {
        const errPayload = await res.json().catch(() => null);
        showToast(
          `Pi-hole blocking toggle failed (${errPayload?.error || `HTTP ${res.status}`}).`,
          'error'
        );
        return;
      }
    } catch (err) {
      showToast(
        `Pi-hole request failed: ${err instanceof Error ? err.message : 'Network error'}`,
        'error'
      );
      return;
    }
  }

  stopPiholeTimer();
  piholeDisabled = nextDisabled;

  if (piholeDisabled) {
    piholeSecondsLeft = 300;
    applyPiholeButtonUi(true, piholeSecondsLeft);
    showToast('Pi-hole DNS blocking paused for 5 minutes.', 'warning');

    piholeTimerInterval = setInterval(() => {
      piholeSecondsLeft -= 1;
      if (piholeSecondsLeft <= 0) {
        stopPiholeTimer();
        piholeDisabled = false;
        applyPiholeButtonUi(false);
        showToast('Pi-hole DNS blocking timer expired (re-enabled).', 'info');
        return;
      }
      applyPiholeButtonUi(true, piholeSecondsLeft);
    }, 1000);
  } else {
    applyPiholeButtonUi(false);
    showToast('Pi-hole DNS blocking re-enabled.', 'success');
  }
}

export async function restartContainer(name, btnId, fetcher = fetch) {
  const btn = document.getElementById(btnId);
  const originalHTML = btn ? btn.innerHTML : '';

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i><span>Restarting...</span>`;
    refreshIcons();
  }

  if (btnId === 'unifi-restart-btn') {
    try {
      const res = await fetcher('/api/unifi/restart', { method: 'POST' });
      const payload = await res.json().catch(() => null);
      if (!res.ok || payload?.ok === false) {
        showToast(`Failed to restart ${name}: ${payload?.error || `HTTP ${res.status}`}`, 'error');
      } else {
        showToast(`${name} restart triggered (${payload?.container || 'container'}).`, 'success');
      }
    } catch (err) {
      showToast(
        `Failed to restart ${name}: ${err instanceof Error ? err.message : 'Network error'}`,
        'error'
      );
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalHTML;
        refreshIcons();
      }
    }
    return;
  }

  showToast(`Container restart action queued for ${name} (no backend endpoint wired yet).`, 'info');
  setTimeout(() => {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = originalHTML;
      refreshIcons();
    }
  }, 1000);
}

export function flushBackendCache() {
  showToast('Cache flush action not wired to backend yet.', 'info');
}

export function triggerWatchtowerScan() {
  const btn = document.getElementById('watchtower-scan-btn');
  const text = document.getElementById('watchtower-btn-text');
  if (!btn || !text) return;

  btn.disabled = true;
  text.textContent = 'Scanning...';
  showToast('Watchtower scan action not wired yet.', 'info');

  setTimeout(() => {
    btn.disabled = false;
    text.textContent = 'Scan Now';
  }, 1000);
}