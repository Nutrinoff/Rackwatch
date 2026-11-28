import { setHeaderPill } from './ui/dom.js';
import { applyEdgeRouterCard } from './ui/cards/edgerouter.js';
import { applyProCurveCard } from './ui/cards/procurve.js';
import { applyUniFiCard } from './ui/cards/unifi.js';
import { applyPiholeCard } from './ui/cards/pihole.js';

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

export function applyTelemetryToDom(snapshot) {
  const targets = snapshot?.targets ?? {};
  const syncLabel = document.getElementById('last-sync-label');
  if (syncLabel && snapshot?.syncedAt) {
    const timeStr = new Date(snapshot.syncedAt).toTimeString().slice(0, 8);
    syncLabel.textContent = `Last synced: ${timeStr}`;
  }

  HEADER_PILL_KEYS.forEach((pillKey) => {
    setHeaderPill(pillKey, targets[pillKey]);
  });

  applyEdgeRouterCard(targets.edgerouter);
  applyProCurveCard(targets.procurve);
  applyUniFiCard(targets.unifi);
  applyPiholeCard(targets.pihole);
}
