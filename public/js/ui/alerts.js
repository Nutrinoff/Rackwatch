import { escapeHtml, refreshIcons } from './dom.js';

const SEVERITY_MAP = {
  error: {
    rowClass: 'alert-error',
    labelClass: 'sev-error',
    icon: 'alert-octagon',
  },
  warning: {
    rowClass: 'alert-warning',
    labelClass: 'sev-warning',
    icon: 'alert-triangle',
  },
  info: {
    rowClass: 'alert-info',
    labelClass: 'sev-info',
    icon: 'info',
  },
};

export function renderAlerts(alerts, filter, onDismiss) {
  const container = document.getElementById('alerts-feed');
  const countBadge = document.getElementById('alert-count-badge');
  const errorCountBadge = document.getElementById('alert-error-count');
  const warningCountBadge = document.getElementById('alert-warning-count');
  if (!container || !countBadge) return;

  const errorCount = alerts.filter((a) => a.severity === 'error').length;
  const warningCount = alerts.filter((a) => a.severity === 'warning').length;
  if (errorCountBadge) errorCountBadge.textContent = `${errorCount} Error`;
  if (warningCountBadge) warningCountBadge.textContent = `${warningCount} Warn`;

  const filtered = filter === 'all'
    ? alerts
    : alerts.filter((a) => a.severity === filter);

  countBadge.textContent = `${alerts.length} Active`;
  countBadge.className = alerts.length > 0
    ? 'sev-warning font-semibold'
    : 'text-body';

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="text-center py-8 text-soft font-mono text-xs border-y border-line/70">
        No ${filter === 'all' ? '' : `${escapeHtml(filter)} `}active alerts.
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map((alert) => {
    const sev = SEVERITY_MAP[alert.severity] ?? SEVERITY_MAP.info;

    return `
      <div class="alert-item ${sev.rowClass} flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div class="flex items-start sm:items-center gap-2.5 min-w-0">
          <span class="inline-flex items-center gap-1 font-mono uppercase text-[10px] font-semibold ${sev.labelClass} shrink-0">
            <i data-lucide="${sev.icon}" class="w-3 h-3"></i>
            ${escapeHtml(alert.severity)}
          </span>
          <span class="font-mono font-semibold text-bright shrink-0">[${escapeHtml(alert.source)}]</span>
          <span class="text-body break-words">${escapeHtml(alert.message)}</span>
        </div>
        <div class="flex items-center gap-3 self-end sm:self-center shrink-0">
          <span class="font-mono text-[11px] text-soft">${escapeHtml(alert.time)}</span>
          <button type="button" data-dismiss-id="${escapeHtml(alert.id)}"
            class="text-soft hover:text-bright transition p-0.5" title="Dismiss" aria-label="Dismiss alert">
            <i data-lucide="x" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('[data-dismiss-id]').forEach((btn) => {
    btn.addEventListener('click', () => onDismiss(btn.dataset.dismissId));
  });

  refreshIcons();
}