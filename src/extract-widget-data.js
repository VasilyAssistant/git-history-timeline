/**
 * Widget data for the animated widget
 *
 * Builds a day-by-day timeline from the same aggregated, public-only data as
 * the page. src/index.js writes it to dist/widget-data.json and
 * src/build-widget.js injects it into templates/widget.html.template.
 */

import { getContributionLevel } from './aggregate.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * @param {string} username
 * @param {object} aggregated - Result of aggregateCommits()
 */
export function buildWidgetData(username, aggregated) {
  const today = new Date().toISOString().split('T')[0];
  const first = aggregated.firstDate || today;

  // Cover at least one full window (365 days) so the widget always has a frame to show
  let startMs = Date.parse(`${first}T00:00:00Z`);
  const endMs = Date.parse(`${today}T00:00:00Z`);
  startMs = Math.min(startMs, endMs - 364 * DAY_MS);

  const days = [];
  for (let ms = startMs; ms <= endMs; ms += DAY_MS) {
    const date = new Date(ms).toISOString().split('T')[0];
    const count = aggregated.byDate[date] || 0;
    const level = getContributionLevel(count, aggregated.yearMaxDaily[date.slice(0, 4)] || 1);
    days.push({ date, count, level });
  }

  return {
    username,
    totalContributions: aggregated.total,
    repoCount: aggregated.repoCount,
    daysWithContributions: days.filter(day => day.count > 0).length,
    firstDate: aggregated.firstDate,
    startDate: days[0].date,
    endDate: days[days.length - 1].date,
    totalDays: days.length,
    days
  };
}
