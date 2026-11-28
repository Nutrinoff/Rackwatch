import { setStatusBadge } from '../dom.js';

export function applyPiholeCard(pihole) {
  setStatusBadge(
    document.getElementById('pihole-status-badge'),
    document.getElementById('pihole-dot'),
    document.getElementById('pihole-status-text'),
    pihole?.ok ? 'online' : (pihole?.status === 'degraded' ? 'degraded' : 'offline'),
    pihole?.ok ? (pihole.data?.blocking === false ? 'Paused' : 'Online') : (pihole?.error || 'Offline')
  );

  if (pihole?.ok && pihole.data) {
    const qEl = document.getElementById('pihole-queries');
    const bEl = document.getElementById('pihole-blocked-pct');
    const gEl = document.getElementById('pihole-gravity');

    if (qEl && typeof pihole.data.queries === 'number') {
      qEl.textContent = pihole.data.queries.toLocaleString();
    }
    if (bEl && pihole.data.blockedPct !== undefined) {
      bEl.textContent = `${pihole.data.blockedPct}%`;
    }
    if (gEl && pihole.data.gravityDomains !== undefined) {
      gEl.textContent = `${Number(pihole.data.gravityDomains).toLocaleString()} domains`;
    }
  }
}
