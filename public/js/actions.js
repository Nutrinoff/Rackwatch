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
    badge.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-amber-500/15 text-amber-400 border border-amber-500/30';
    dot.className = 'w-1.5 h-1.5 rounded-full bg-amber-400 glow-amber';
    statusText.textContent = 'Paused';
    btn.className = 'w-full py-2 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center justify-center gap-2 transition';
    btnLabel.textContent = `Resume Blocking (${mins}:${secs})`;
  } else {
    badge.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
    dot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-400 glow-green';
    statusText.textContent = 'Blocking';
    btn.className = 'w-full py-2 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-medium flex items-center justify-center gap-2 transition';
    btnLabel.textContent = 'Disable Blocking (5m)';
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
    text.textContent = 'Trigger Scan Now';
  }, 1000);
}