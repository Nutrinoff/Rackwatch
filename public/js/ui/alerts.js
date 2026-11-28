import { escapeHtml, refreshIcons } from './dom.js';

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
    ? 'px-2 py-0.5 rounded-full text-xs font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30'
    : 'px-2 py-0.5 rounded-full text-xs font-mono bg-slate-800 text-slate-300 border border-slate-700';

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="text-center py-8 text-slate-500 font-mono text-xs border border-dashed border-slateBorder rounded-lg">
        No ${filter === 'all' ? '' : `${escapeHtml(filter)} `}active alerts.
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map((alert) => {
    let badgeStyle = 'bg-sky-500/10 text-sky-400 border-sky-500/20';
    let icon = 'info';
    let rowBorder = 'border-slateBorder/80';

    if (alert.severity === 'error') {
      badgeStyle = 'bg-rose-500/15 text-rose-400 border-rose-500/30';
      icon = 'alert-octagon';
      rowBorder = 'border-rose-500/30 bg-rose-950/10';
    } else if (alert.severity === 'warning') {
      badgeStyle = 'bg-amber-500/15 text-amber-400 border-amber-500/30';
      icon = 'alert-triangle';
      rowBorder = 'border-amber-500/25 bg-amber-950/10';
    }

    return `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-obsidian/70 border ${rowBorder} rounded-lg px-3.5 py-2.5 text-xs">
        <div class="flex items-start sm:items-center gap-3">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono uppercase text-[10px] font-semibold border ${badgeStyle} shrink-0">
            <i data-lucide="${icon}" class="w-3 h-3"></i>
            ${escapeHtml(alert.severity)}
          </span>
          <span class="font-mono font-semibold text-slate-300 shrink-0">[${escapeHtml(alert.source)}]</span>
          <span class="text-slate-300">${escapeHtml(alert.message)}</span>
        </div>
        <div class="flex items-center gap-3 self-end sm:self-center shrink-0">
          <span class="font-mono text-[11px] text-slate-500">${escapeHtml(alert.time)}</span>
          <button type="button" data-dismiss-id="${escapeHtml(alert.id)}" class="text-slate-500 hover:text-slate-200 transition" title="Dismiss">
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
