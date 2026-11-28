/**
 * Format a byte count into a human-readable string.
 */
function formatBytes(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num < 0) return '—';
  if (num < 1024) return `${num} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let val = num;
  let idx = -1;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(val >= 100 ? 0 : 1)} ${units[idx]}`;
}

/**
 * Format a duration in seconds into a compact uptime string.
 */
function formatUptime(seconds, { includeMinutesWithDays = false, emptyFallback = '—' } = {}) {
  const sec = Number(seconds);
  if (!Number.isFinite(sec) || sec <= 0) return emptyFallback;
  const totalSeconds = Math.floor(sec);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);

  if (days > 0) {
    return includeMinutesWithDays ? `${days}d ${hours}h ${mins}m` : `${days}d ${hours}h`;
  }
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

module.exports = { formatBytes, formatUptime };
