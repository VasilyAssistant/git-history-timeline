/**
 * Commit Aggregation
 * 
 * Processes contribution data into structured format for visualization.
 */

/**
 * Aggregate contributions by date and year.
 * Only items verified as public are counted; nothing else reaches the page.
 */
export function aggregateCommits(contributions) {
  const byDate = {};      // "2025-01-13" -> count
  const byYear = {};      // "2025" -> { "2025-01-13" -> count, ... }
  const repoCounts = {};  // "owner/name" -> count
  const itemsByDate = {}; // "2025-01-13" -> [{ repo, type, title, url, date }, ...]
  let total = 0;
  let firstDate = null;

  for (const item of contributions) {
    if (item.private !== false) continue;

    // Parse date in UTC
    const dateKey = new Date(item.date).toISOString().split('T')[0]; // "2025-01-13"
    const year = dateKey.substring(0, 4);

    byDate[dateKey] = (byDate[dateKey] || 0) + 1;
    (itemsByDate[dateKey] = itemsByDate[dateKey] || []).push({
      repo: item.repo,
      type: item.type,
      title: typeof item.title === 'string' ? item.title : '',
      url: item.url,
      date: item.date
    });
    if (!byYear[year]) {
      byYear[year] = {};
    }
    byYear[year][dateKey] = (byYear[year][dateKey] || 0) + 1;
    repoCounts[item.repo] = (repoCounts[item.repo] || 0) + 1;
    total++;
    if (firstDate === null || dateKey < firstDate) firstDate = dateKey;
  }

  // Each day's items grouped by repository: busiest repository first, then by time
  for (const items of Object.values(itemsByDate)) {
    const perRepo = {};
    for (const item of items) perRepo[item.repo] = (perRepo[item.repo] || 0) + 1;
    items.sort((a, b) => perRepo[b.repo] - perRepo[a.repo] ||
      a.repo.localeCompare(b.repo) || a.date.localeCompare(b.date));
  }

  const repos = Object.entries(repoCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  // Calculate year totals and per-year max daily counts
  const yearTotals = {};
  const yearMaxDaily = {};

  for (const year of Object.keys(byYear)) {
    const yearDailyCounts = Object.values(byYear[year]);
    yearTotals[year] = yearDailyCounts.reduce((a, b) => a + b, 0);
    yearMaxDaily[year] = Math.max(...yearDailyCounts, 0);
  }

  return {
    byDate,
    itemsByDate,   // Per-day items; each list's length equals byDate[day]
    byYear,
    yearTotals,
    yearMaxDaily,  // Per-year max for proper color scaling
    total,         // Equals the sum of the repository rows
    firstDate,     // Earliest contribution day, or null
    repoCount: repos.length,
    repos,         // Per-repository totals
    years: Object.keys(byYear).sort((a, b) => b - a) // Descending
  };
}

/**
 * Generate contribution level (0-4) based on commit count
 * Uses quartile-based scaling similar to GitHub
 */
export function getContributionLevel(count, maxDaily) {
  if (count === 0) return 0;
  if (maxDaily <= 4) {
    // For low-activity users, use absolute thresholds
    if (count >= 4) return 4;
    if (count >= 3) return 3;
    if (count >= 2) return 2;
    return 1;
  }
  
  // For active users, use relative thresholds
  const ratio = count / maxDaily;
  if (ratio >= 0.75) return 4;
  if (ratio >= 0.5) return 3;
  if (ratio >= 0.25) return 2;
  return 1;
}

/**
 * Generate calendar data for a year
 * Returns an array of weeks, each containing 7 days
 * 
 * @param {string} year - The year to generate
 * @param {object} byYear - Commits organized by year
 * @param {object} yearMaxDaily - Per-year max daily commits for color scaling
 */
export function generateYearCalendar(year, byYear, yearMaxDaily) {
  const yearData = byYear[year] || {};
  const maxDaily = yearMaxDaily[year] || 1; // Use THIS year's max for color scaling
  const weeks = [];
  
  // Start from the first day of the year
  const startDate = new Date(Date.UTC(parseInt(year), 0, 1));
  const endDate = new Date(Date.UTC(parseInt(year), 11, 31));
  
  // Adjust to start from Sunday
  const firstDayOfWeek = startDate.getUTCDay();
  startDate.setUTCDate(startDate.getUTCDate() - firstDayOfWeek);
  
  let currentDate = new Date(startDate);
  
  while (currentDate <= endDate || currentDate.getUTCDay() !== 0) {
    const week = [];
    
    for (let day = 0; day < 7; day++) {
      const dateKey = currentDate.toISOString().split('T')[0];
      const currentYear = currentDate.getUTCFullYear().toString();
      const count = (currentYear === year) ? (yearData[dateKey] || 0) : 0;
      const inYear = currentYear === year;
      
      week.push({
        date: dateKey,
        count,
        level: inYear ? getContributionLevel(count, maxDaily) : -1,
        inYear
      });
      
      currentDate.setUTCDate(currentDate.getUTCDate() + 1);
    }
    
    weeks.push(week);
    
    // Stop after we've passed the end of the year
    if (currentDate.getUTCFullYear() > parseInt(year)) {
      break;
    }
  }
  
  return weeks;
}
