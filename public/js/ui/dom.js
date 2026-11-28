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

const BADGE_STYLES = {
  unknown: {
    badge: 'status-badge text-soft',
    dot: 'status-dot bg-muted',
    defaultText: 'Unknown',
  },
  online: {
    badge: 'status-badge text-teal-400',
    dot: 'status-dot bg-teal-400 glow-green',
    defaultText: 'Online',
  },
  degraded: {
    badge: 'status-badge text-orange-400',
    dot: 'status-dot bg-orange-400 glow-amber',
    defaultText: 'Degraded',
  },
  offline: {
    badge: 'status-badge text-rose-400',
    dot: 'status-dot bg-rose-400 glow-red',
    defaultText: 'Offline',
  },
};

export function setStatusBadge(badgeEl, dotEl, textEl, state, label) {
  if (!badgeEl || !textEl) return;
  const cfg = BADGE_STYLES[state] ?? BADGE_STYLES.unknown;
  badgeEl.className = cfg.badge;
  if (dotEl) dotEl.className = cfg.dot;
  textEl.textContent = label ?? cfg.defaultText;
}

export function setHeaderPill(pillKey, targetResult) {
  const pill = document.getElementById(`pill-${pillKey}`);
  if (!pill) return;

  const dot = pill.querySelector('[data-dot]');
  const ok = Boolean(targetResult?.ok);
  const status = targetResult?.status ?? 'unknown';

  if (ok) {
    pill.className = 'inline-flex items-center gap-1.5 text-teal-400 cursor-default';
    if (dot) dot.className = 'status-dot bg-teal-400 glow-green';
  } else if (status === 'degraded') {
    pill.className = 'inline-flex items-center gap-1.5 text-orange-400 cursor-default';
    if (dot) dot.className = 'status-dot bg-orange-400 glow-amber';
  } else if (status === 'offline' || status === 'error') {
    pill.className = 'inline-flex items-center gap-1.5 text-rose-400 cursor-default';
    if (dot) dot.className = 'status-dot bg-rose-400 glow-red';
  } else {
    pill.className = 'inline-flex items-center gap-1.5 text-soft cursor-default';
    if (dot) dot.className = 'status-dot bg-muted';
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
    if (btn) btn.className = 'live-btn rounded-[3px]';
    if (pulse) pulse.className = 'live-pulse bg-teal-400 animate-ping';
    if (text) text.textContent = `Live (${Math.max(1, Math.round(intervalMs / 1000))}s)`;
    if (runtimeEl) {
      runtimeEl.textContent = 'Polling';
      runtimeEl.className = 'text-teal-400';
    }
  } else {
    if (btn) btn.className = 'live-btn paused rounded-[3px]';
    if (pulse) pulse.className = 'live-pulse bg-muted';
    if (text) text.textContent = 'Paused';
    if (runtimeEl) {
      runtimeEl.textContent = 'Paused';
      runtimeEl.className = 'text-soft';
    }
  }
}