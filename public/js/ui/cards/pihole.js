import { setStatusBadge } from '../dom.js';

export function applyPiholeCard(pihole) {
  const isPaused = Boolean(pihole?.ok && pihole.data?.blocking === false);
  const badgeState = pihole?.ok
    ? (isPaused ? 'degraded' : 'online')
    : (pihole?.status === 'degraded' ? 'degraded' : 'offline');

  setStatusBadge(
    document.getElementById('pihole-status-badge'),
    document.getElementById('pihole-dot'),
    document.getElementById('pihole-status-text'),
    badgeState,
    pihole?.ok ? (isPaused ? 'Paused' : 'Online') : (pihole?.error || 'Offline')
  );

  const toggleBtnLabel = document.getElementById('pihole-btn-label');
  if (toggleBtnLabel) {
    toggleBtnLabel.textContent = isPaused ? 'Resume' : 'Pause 5m';
  }

  const qEl = document.getElementById('pihole-queries');
  const bEl = document.getElementById('pihole-blocked-pct');
  const gEl = document.getElementById('pihole-gravity');

  if (pihole?.ok && pihole.data) {
    if (qEl) {
      qEl.textContent = typeof pihole.data.queries === 'number'
        ? pihole.data.queries.toLocaleString()
        : '—';
    }
    if (bEl) {
      bEl.textContent = pihole.data.blockedPct !== undefined
        ? `${pihole.data.blockedPct}%`
        : '—';
    }
    if (gEl) {
      gEl.textContent = pihole.data.gravityDomains !== undefined
        ? `${Number(pihole.data.gravityDomains).toLocaleString()} domains`
        : '—';
    }
  } else {
    if (qEl) qEl.textContent = '—';
    if (bEl) bEl.textContent = '—';
    if (gEl) gEl.textContent = '—';
  }
}