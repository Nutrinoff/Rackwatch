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
  let colors = 'bg-slateCard border-slate-700 text-slate-200';
  let icon = 'info';

  if (type === 'success') {
    colors = 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200';
    icon = 'check-circle-2';
  } else if (type === 'warning' || type === 'error') {
    colors = 'bg-rose-950/90 border-rose-500/40 text-rose-200';
    icon = 'alert-octagon';
  }

  toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-lg border shadow-2xl text-xs font-medium backdrop-blur-md transition-all duration-300 translate-y-2 opacity-0 ${colors}`;
  toast.innerHTML = `<i data-lucide="${icon}" class="w-4 h-4 shrink-0"></i><span>${escapeHtml(message)}</span>`;

  container.appendChild(toast);
  refreshIcons();

  requestAnimationFrame(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
  });

  setTimeout(() => {
    toast.classList.add('translate-y-2', 'opacity-0');
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

const BADGE_STYLES = {
  unknown: {
    badge: 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-slate-800/90 text-slate-400 border border-slate-700',
    dot: 'w-2 h-2 rounded-full bg-slate-500',
    defaultText: 'Unknown',
  },
  online: {
    badge: 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
    dot: 'w-2 h-2 rounded-full bg-emerald-400 glow-green',
    defaultText: 'Online',
  },
  degraded: {
    badge: 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30',
    dot: 'w-2 h-2 rounded-full bg-amber-400 glow-amber',
    defaultText: 'Degraded',
  },
  offline: {
    badge: 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-medium bg-rose-500/15 text-rose-400 border border-rose-500/30',
    dot: 'w-2 h-2 rounded-full bg-rose-400 glow-red',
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
    pill.className = 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
    if (dot) dot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-400 glow-green';
  } else if (status === 'degraded') {
    pill.className = 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30';
    if (dot) dot.className = 'w-1.5 h-1.5 rounded-full bg-amber-400 glow-amber';
  } else if (status === 'offline' || status === 'error') {
    pill.className = 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400 border border-rose-500/30';
    if (dot) dot.className = 'w-1.5 h-1.5 rounded-full bg-rose-400 glow-red';
  } else {
    pill.className = 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800/90 text-slate-400 border border-slate-700';
    if (dot) dot.className = 'w-1.5 h-1.5 rounded-full bg-slate-500';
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
    if (btn) btn.className = 'flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium hover:bg-emerald-500/20 transition';
    if (pulse) pulse.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-ping';
    if (text) text.textContent = `Live (${Math.max(1, Math.round(intervalMs / 1000))}s)`;
    if (runtimeEl) {
      runtimeEl.textContent = 'Polling';
      runtimeEl.className = 'text-emerald-400';
    }
  } else {
    if (btn) btn.className = 'flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slateCard border border-slate-700 text-slate-400 text-xs font-medium hover:text-white transition';
    if (pulse) pulse.className = 'w-2 h-2 rounded-full bg-slate-500';
    if (text) text.textContent = 'Paused';
    if (runtimeEl) {
      runtimeEl.textContent = 'Paused';
      runtimeEl.className = 'text-slate-400';
    }
  }
}
