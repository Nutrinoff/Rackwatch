import { setHeaderPill } from './ui/dom.js';
import { applyEdgeRouterCard } from './ui/cards/edgerouter.js';
import { applyProCurveCard } from './ui/cards/procurve.js';
import { applyUniFiCard } from './ui/cards/unifi.js';
import { applyPiholeCard } from './ui/cards/pihole.js';
import { applyUnraidCard } from './ui/cards/unraid.js';

export {
  refreshIcons,
  showToast,
  setStatusBadge,
  setPollingIndicator,
} from './ui/dom.js';
export { renderAlerts } from './ui/alerts.js';
export { drawSparkline } from './ui/sparkline.js';
export { initEdgeRouterLeaseTabs } from './ui/cards/edgerouter.js';
export { inspectPort, renderSwitchPorts } from './ui/cards/procurve.js';

const HEADER_PILL_KEYS = [
  'edgerouter',
  'procurve',
  'unifi',
  'unraid',
  'pihole',
  'heroesvaultBackend',
  'jellyfin',
  'watchtower',
];

function formatSyncTime(syncedAt) {
  if (!syncedAt) return null;
  const date = syncedAt instanceof Date ? syncedAt : new Date(syncedAt);
  if (Number.isNaN(date.getTime())) return null;
  return date.toTimeString().slice(0, 8);
}

export function applyTelemetryToDom(snapshot) {
  const targets = snapshot?.targets && typeof snapshot.targets === 'object' ? snapshot.targets : {};

  const syncLabel = document.getElementById('last-sync-label');
  const timeStr = formatSyncTime(snapshot?.syncedAt);
  if (syncLabel && timeStr) {
    syncLabel.textContent = `Last synced: ${timeStr}`;
  }

  for (const pillKey of HEADER_PILL_KEYS) {
    setHeaderPill(pillKey, targets[pillKey]);
  }

  applyEdgeRouterCard(targets.edgerouter);
  applyProCurveCard(targets.procurve);
  applyUniFiCard(targets.unifi);
  applyPiholeCard(targets.pihole);
  applyUnraidCard(targets.unraid);
}