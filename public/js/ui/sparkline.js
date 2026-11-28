export function drawSparkline(rxHistory, txHistory) {
  const rxLine = document.getElementById('rx-line');
  const rxArea = document.getElementById('rx-area');
  const txLine = document.getElementById('tx-line');
  if (!rxLine || !rxArea || !txLine) return;

  if (!Array.isArray(rxHistory) || rxHistory.length < 2) {
    rxLine.setAttribute('d', '');
    rxArea.setAttribute('d', '');
    txLine.setAttribute('d', '');
    return;
  }

  const width = 300;
  const height = 48;
  const maxVal = Math.max(100, ...rxHistory, ...(txHistory ?? []));

  const toPoints = (arr) => arr.map((val, idx) => {
    const x = (idx / (arr.length - 1)) * width;
    const y = height - (Math.min(Math.max(val, 0), maxVal) / maxVal) * (height - 6) - 3;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const rxPts = toPoints(rxHistory);
  const txPts = toPoints(txHistory ?? []);

  rxLine.setAttribute('d', `M ${rxPts.join(' L ')}`);
  rxArea.setAttribute('d', `M 0,${height} L ${rxPts.join(' L ')} L ${width},${height} Z`);
  if (txPts.length >= 2) {
    txLine.setAttribute('d', `M ${txPts.join(' L ')}`);
  } else {
    txLine.setAttribute('d', '');
  }
}