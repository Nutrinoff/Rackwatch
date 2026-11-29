import { setStatusBadge } from '../dom.js';

function setText(id, value, fallback = '—') {
  const el = document.getElementById(id);
  if (el) el.textContent = value || fallback;
}

function formatOsLabel(version) {
  if (!version) return 'Unraid OS';
  return /^unraid\b/i.test(version) ? version : `Unraid ${version}`;
}

function applyStatusTone(el, metaStr) {
  if (!el) return;
  el.classList.remove('state-online', 'state-degraded', 'state-offline', 'state-unknown');
  const val = String(metaStr || '').trim().toLowerCase();

  if (!val || val === '—' || val.includes('no containers')) {
    el.classList.add('state-unknown');
  } else if (val.includes('error') || val.includes('fail') || val.includes('stop')) {
    el.classList.add('state-offline');
  } else if (val.includes('stopped') || val.includes('warn') || val.includes('degraded')) {
    el.classList.add('state-degraded');
  } else {
    el.classList.add('state-online');
  }
}

export function applyUnraidCard(unraidRes) {
  const ok = Boolean(unraidRes?.ok && unraidRes?.data);
  const status = unraidRes?.status ?? (ok ? 'online' : 'unknown');
  const data = ok ? unraidRes.data : null;

  const badgeState = ok
    ? (data?.status === 'degraded' || status === 'degraded' ? 'degraded' : 'online')
    : (status === 'degraded' ? 'degraded' : (status === 'unconfigured' ? 'unknown' : 'offline'));

  const badgeLabel = ok
    ? (badgeState === 'degraded' ? 'Degraded' : 'Online')
    : (status === 'unconfigured' ? 'Unconfigured' : (unraidRes?.error || 'Offline'));

  setStatusBadge(
    document.getElementById('unraid-status-badge'),
    document.getElementById('unraid-status-dot'),
    document.getElementById('unraid-status-text'),
    badgeState,
    badgeLabel
  );

  const subtitleEl = document.getElementById('unraid-subtitle');
  if (subtitleEl) {
    if (data) {
      const parts = [
        data.hostname,
        formatOsLabel(data.version),
        data.uptime ? `Up ${data.uptime}` : null,
      ].filter(Boolean);
      subtitleEl.textContent = parts.join(' · ');
    } else {
      subtitleEl.textContent = unraidRes?.error
        ? `Unraid OS · ${unraidRes.error}`
        : 'Unraid OS · Awaiting telemetry';
    }
  }

  const hasPct = typeof data?.arrayUsedPct === 'number' && Number.isFinite(data.arrayUsedPct);
  const pct = hasPct ? Math.max(0, Math.min(100, data.arrayUsedPct)) : 0;

  const hasSummary = Boolean(data?.arrayUsedFormatted && data?.arrayTotalFormatted);
  setText(
    'unraid-array-summary',
    hasSummary
      ? (hasPct
          ? `${data.arrayUsedFormatted} / ${data.arrayTotalFormatted} (${pct.toFixed(0)}%)`
          : `${data.arrayUsedFormatted} / ${data.arrayTotalFormatted}`)
      : null,
    '— / —'
  );

  const barEl = document.getElementById('unraid-array-bar');
  if (barEl) {
    barEl.style.width = data && hasPct ? `${pct}%` : '0%';
    barEl.classList.remove('bar-warn', 'bar-crit');
    if (data && hasPct) {
      if (pct >= 90) barEl.classList.add('bar-crit');
      else if (pct >= 75) barEl.classList.add('bar-warn');
    }
  }

  setText('unraid-array-free', data?.arrayFreeFormatted ? `Free: ${data.arrayFreeFormatted}` : null, 'Free: —');
  setText('unraid-cache-summary', data?.cacheSummary ? `Cache Pool: ${data.cacheSummary}` : null, 'Cache Pool: —');

  setText('unraid-cpu', data?.cpuLoad);
  setText('unraid-cpu-meta', data?.cpuMeta);

  setText('unraid-ram', data?.ramUsed);
  setText('unraid-ram-pct', data?.ramPct);

  setText('unraid-containers-val', data?.containersVal);
  setText('unraid-containers-meta', data?.containersMeta);
  applyStatusTone(document.getElementById('unraid-containers-meta'), data?.containersMeta);

  setText('unraid-loadavg-val', data?.loadAvgVal);
  setText('unraid-loadavg-meta', data?.loadAvgMeta);

  setText('unraid-rootfs-pct', data?.rootfsPct);
  setText('unraid-rootfs-meta', data?.rootfsMeta);

  setText('unraid-uptime-val', data?.uptimeVal ?? data?.uptime);
  setText('unraid-uptime-meta', data?.uptimeMeta);
}