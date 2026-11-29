export function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

export function escapeHtml(val) {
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
  let variantClass = '';
  let icon = 'info';

  if (type === 'success') {
    variantClass = 'toast-ok';
    icon = 'check-circle-2';
  } else if (type === 'warning') {
    variantClass = 'toast-warn';
    icon = 'alert-triangle';
  } else if (type === 'error') {
    variantClass = 'toast-error';
    icon = 'alert-octagon';
  }

  toast.className = `toast ${variantClass} translate-y-2 opacity-0 transition-all duration-200`;
  toast.innerHTML = `<i data-lucide="${icon}" class="w-4 h-4 shrink-0"></i><span>${escapeHtml(message)}</span>`;

  container.appendChild(toast);
  refreshIcons();

  requestAnimationFrame(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
  });

  setTimeout(() => {
    toast.classList.add('translate-y-2', 'opacity-0');
    setTimeout(() => toast.remove(), 200);
  }, 3200);
}

const STATE_CONFIG = {
  unknown: {
    stateClass: 'state-unknown',
    defaultText: 'Unknown',
  },
  online: {
    stateClass: 'state-online',
    defaultText: 'Online',
  },
  degraded: {
    stateClass: 'state-degraded',
    defaultText: 'Degraded',
  },
  offline: {
    stateClass: 'state-offline',
    defaultText: 'Offline',
  },
};

function resolveStateKey(targetResult) {
  if (targetResult?.ok) return 'online';
  const status = targetResult?.status ?? 'unknown';
  if (status === 'degraded') return 'degraded';
  if (status === 'offline' || status === 'error') return 'offline';
  return 'unknown';
}

export function setStatusBadge(badgeEl, dotEl, textEl, state, label) {
  if (!badgeEl || !textEl) return;
  const cfg = STATE_CONFIG[state] ?? STATE_CONFIG.unknown;
  badgeEl.className = `status-badge ${cfg.stateClass}`;
  if (dotEl) dotEl.className = 'status-dot';
  textEl.textContent = label ?? cfg.defaultText;
}

export function setHeaderPill(pillKey, targetResult) {
  const pill = document.getElementById(`pill-${pillKey}`);
  if (!pill) return;

  const dot = pill.querySelector('[data-dot]');
  const cfg = STATE_CONFIG[resolveStateKey(targetResult)] ?? STATE_CONFIG.unknown;
  pill.className = `inline-flex items-center gap-1.5 cursor-default ${cfg.stateClass}`;
  if (dot) dot.className = 'status-dot';
}

export function setPollingIndicator(enabled, intervalMs = 3000) {
  const btn = document.getElementById('live-toggle-btn');
  const pulse = document.getElementById('live-pulse');
  const text = document.getElementById('live-toggle-text');
  const intervalEl = document.getElementById('footer-poll-interval');
  const runtimeEl = document.getElementById('footer-runtime-state');

  if (intervalEl) intervalEl.textContent = `${intervalMs}ms`;

  if (enabled) {
    if (btn) btn.className = 'live-btn rounded-[3px]';
    if (pulse) pulse.className = 'live-pulse state-online animate-ping';
    if (text) text.textContent = `Live (${Math.max(1, Math.round(intervalMs / 1000))}s)`;
    if (runtimeEl) {
      runtimeEl.textContent = 'Polling';
      runtimeEl.className = 'state-online';
    }
  } else {
    if (btn) btn.className = 'live-btn paused rounded-[3px]';
    if (pulse) pulse.className = 'live-pulse state-unknown';
    if (text) text.textContent = 'Paused';
    if (runtimeEl) {
      runtimeEl.textContent = 'Paused';
      runtimeEl.className = 'state-unknown';
    }
  }
}