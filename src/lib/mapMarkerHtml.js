import { getWaypointDay, inferWaypointType } from './routeHelpers';

export function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const BREAKFAST_SVG =
  '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" x2="6" y1="2" y2="4"/><line x1="10" x2="10" y1="2" y2="4"/><line x1="14" x2="14" y1="2" y2="4"/></svg>';
const FOOD_SVG =
  '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>';
const STAY_SVG =
  '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
const FLAG_SVG =
  '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/></svg>';

export function buildHumanMarkerHtml(tracker, isSelf, isLiveNow = true) {
  const safeName = escapeHtml(tracker.name || 'Padayatri');
  const pct = Number.isFinite(Number(tracker.progressPct)) ? `${tracker.progressPct}%` : '';

  const svgBody = `
    <svg viewBox="0 0 36 36" width="26" height="26" aria-hidden="true">
      <circle cx="18" cy="7.2" r="3.6" fill="${isSelf ? '#14532d' : '#6e1d21'}" />
      <path d="M16.2 11.4c1.2-.5 2.6-.4 3.6.3l4.2 3.2c.7.5.8 1.5.3 2.1-.5.6-1.4.7-2.1.2l-2.6-2-.8 4.9 4 4.8c.3.4.5.9.5 1.4v4.4c0 .9-.7 1.6-1.6 1.6s-1.6-.7-1.6-1.6v-3.8l-3.6-4.1-2.5 3.6-1.3 4.6c-.2.8-1.1 1.3-1.9 1.1-.8-.2-1.3-1.1-1.1-1.9l1.4-5.1c.1-.3.2-.5.4-.7l2.9-4.1.9-4.8-2.4 1.6-.8 2.8c-.2.8-1.1 1.2-1.8 1-.8-.2-1.2-1.1-1-1.8l1-3.5c.1-.4.4-.7.7-.9l3.7-2.6z" fill="${isSelf ? '#166534' : '#7b1e23'}" />
      <path d="M16.7 11.4c1.3-.3 2.7.2 3.4 1.2l-.9 5.3-3.2-.7.7-5.8z" fill="#e09a2b" />
    </svg>
  `;

  return `
    <div class="human-marker-wrap ${isSelf ? 'is-self' : ''} ${isLiveNow ? 'is-live-now' : 'is-paused'}">
      ${isLiveNow ? '<div class="human-marker-pulse"></div>' : ''}
      <div class="human-marker-avatar">${svgBody}</div>
      <div class="human-marker-label">
        <span>${safeName}</span>
        ${pct ? `<small>${pct}</small>` : ''}
      </div>
    </div>
  `;
}

export function buildWalkerPopupHtml(tracker, isSelf) {
  const pct = Number(tracker.progressPct) || 0;
  return `
    <div style="min-width:160px;font-family:sans-serif;">
      <strong>${escapeHtml(tracker.name || 'Padayatri')}${isSelf ? ' (You)' : ''}</strong>
      <div style="font-size:12px;color:#5c3d35;margin-top:3px;">
        Progress: <strong>${pct}%</strong>
        ${tracker.nextStopName ? ` • Near ${escapeHtml(tracker.nextStopName)}` : ''}
      </div>
      ${
        Number(tracker.speedKmh) > 0
          ? `<div style="font-size:11px;color:#6f5c52;">Speed: ${tracker.speedKmh} km/h</div>`
          : ''
      }
    </div>
  `;
}

export function buildWaypointMarkerHtml(wp, index, total) {
  const stopType = inferWaypointType(wp, index, total);
  const safeTitle = escapeHtml(wp.name || `Stop ${index + 1}`);
  const dayNum = getWaypointDay(wp);
  const dayPrefix = `D${dayNum}`;

  let badgeHtml = `<span>${dayPrefix} • #${index + 1}</span>`;
  let roleClass = 'is-stop';

  if (stopType === 'start') {
    badgeHtml = `${FLAG_SVG} <span>${dayPrefix} START</span>`;
    roleClass = 'is-start';
  } else if (stopType === 'end') {
    badgeHtml = `${FLAG_SVG} <span>${dayPrefix} END</span>`;
    roleClass = 'is-end';
  } else if (stopType === 'breakfast') {
    badgeHtml = `${BREAKFAST_SVG} <span>${dayPrefix} BFAST</span>`;
    roleClass = 'is-breakfast';
  } else if (stopType === 'food') {
    badgeHtml = `${FOOD_SVG} <span>${dayPrefix} LUNCH</span>`;
    roleClass = 'is-food';
  } else if (stopType === 'stay') {
    badgeHtml = `${STAY_SVG} <span>${dayPrefix} HALT</span>`;
    roleClass = 'is-stay';
  }

  return `
    <div class="route-stop-wrap ${roleClass}" title="${safeTitle}">
      <span class="route-stop-pin">${badgeHtml}</span>
      <span class="route-stop-caption">${safeTitle}</span>
    </div>
  `;
}

export function buildWaypointPopupHtml(wp, index, total, draggablePins = false) {
  const stopType = inferWaypointType(wp, index, total);
  const dayNum = getWaypointDay(wp);
  const typeLabel =
    stopType === 'start'
      ? 'Start Point'
      : stopType === 'end'
        ? 'End Point'
        : stopType === 'breakfast'
          ? 'Breakfast Point'
          : stopType === 'food'
            ? 'Lunch Point'
          : stopType === 'stay'
            ? 'Halting Point'
            : `Checkpoint #${index + 1}`;
  return `<strong>${escapeHtml(wp.name || `Stop ${index + 1}`)}</strong><br/><small>Day ${dayNum} • ${typeLabel}</small>${
    wp.note ? `<div style="margin-top:4px;font-size:12px;">${escapeHtml(wp.note)}</div>` : ''
  }${draggablePins ? '<div style="margin-top:4px;font-size:11px;color:#666;">Drag unlocked pin to move (auto-updates place name)</div>' : ''}`;
}
