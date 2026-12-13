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

  // Per-day repository counts refer to repository names by index to keep the data small
  const repoNames = [];
  const repoIndex = new Map();
  const itemsByDate = aggregated.itemsByDate || {};

  const days = [];
  for (let ms = startMs; ms <= endMs; ms += DAY_MS) {
    const date = new Date(ms).toISOString().split('T')[0];
    const count = aggregated.byDate[date] || 0;
    const level = getContributionLevel(count, aggregated.yearMaxDaily[date.slice(0, 4)] || 1);
    const day = { date, count, level };
    if (count > 0) day.repos = repoCounts(itemsByDate[date] || [], repoNames, repoIndex);
    days.push(day);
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
    repoNames,
    days
  };
}

/** [[repoNameIndex, count], ...] for one day, busiest repository first */
function repoCounts(items, repoNames, repoIndex) {
  const counts = new Map();
  for (const item of items) counts.set(item.repo, (counts.get(item.repo) || 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, count]) => {
      if (!repoIndex.has(name)) {
        repoIndex.set(name, repoNames.length);
        repoNames.push(name);
      }
      return [repoIndex.get(name), count];
    });
}
