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

    const mins = Math.floor(Math.max(0, secondsLeft) / 60);
    const secs = String(Math.max(0, secondsLeft) % 60).padStart(2, '0');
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

  // Optional live POST to Pi-hole v6 /api/dns/blocking if configured
  if (piholeCfg?.blockingEndpoint) {
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (piholeCfg.sid) headers['X-FTL-SID'] = piholeCfg.sid;

      const body = nextDisabled
        ? JSON.stringify({ blocking: false, timer: 300 })
        : JSON.stringify({ blocking: true });

      const res = await fetcher(piholeCfg.blockingEndpoint, {
        method: 'POST',
        headers,
        body,
      });

      if (!res.ok) {
        showToast(`Pi-hole blocking toggle failed (HTTP ${res.status}).`, 'error');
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

export function restartContainer(name, btnId) {
  const btn = document.getElementById(btnId);
  if (!btn) return;

  const originalHTML = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<i data-lucide="loader-2" class="w-3.5 h-3.5 animate-spin"></i><span>Restarting...</span>`;
  refreshIcons();
  showToast(`Container restart action queued for ${name} (no backend endpoint wired yet).`, 'info');

  setTimeout(() => {
    btn.disabled = false;
    btn.innerHTML = originalHTML;
    refreshIcons();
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