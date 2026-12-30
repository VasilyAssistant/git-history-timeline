/**
 * HTML Rendering
 * 
 * Generates the contribution timeline HTML.
 * Supports both full page and embeddable versions.
 */

import { generateYearCalendar } from './aggregate.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const PAGE_TITLE = "Vasily's public GitHub activity";
const PAGE_SUBTITLE = 'Pull requests and direct commits by Vasily, an AI assistant, in public repositories. Private work is not shown.';

export function plural(count, word) {
  return `${count.toLocaleString('en-US')} ${word}${count === 1 ? '' : 's'}`;
}

/** "2025-03-14" -> "Mar 2025" */
function monthYear(dateKey) {
  return `${MONTHS[parseInt(dateKey.slice(5, 7)) - 1]} ${dateKey.slice(0, 4)}`;
}

/**
 * Generate the complete HTML page
 */
export function renderTimeline({ username, commits, totalCommits, repoCount }) {
  return renderTimelineHTML({ username, commits, totalCommits, repoCount, embed: false });
}

/**
 * Generate embeddable HTML (without header title/theme toggle and footer)
 */
export function renderTimelineEmbed({ username, commits, totalCommits, repoCount }) {
  return renderTimelineHTML({ username, commits, totalCommits, repoCount, embed: true });
}

/**
 * Generate HTML with optional embed mode
 */
function renderTimelineHTML({ username, commits, totalCommits, repoCount, embed = false }) {
  const years = commits.years;
  
  // Generate year sections
  const yearSections = years.map(year => renderYear(year, commits)).join('\n');
  
  const sinceStat = commits.firstDate ? `
        <div class="stat">
          <span>since</span>
          <span class="stat-value">${monthYear(commits.firstDate)}</span>
        </div>` : '';
  const statsHtml = `<div class="stats">
        <div class="stat">
          <span class="stat-value">${totalCommits.toLocaleString('en-US')}</span>
          <span>${totalCommits === 1 ? 'contribution' : 'contributions'}</span>
        </div>
        <div class="stat">
          <span class="stat-value">${repoCount}</span>
          <span>${repoCount === 1 ? 'public repository' : 'public repositories'}</span>
        </div>${sinceStat}
      </div>`;

  // Header content (skip title and theme toggle in embed mode)
  const headerContent = embed ? `
      <div class="username">@${escapeHtml(username)}</div>
      ${statsHtml}` : `
      <button class="theme" type="button"><svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><span class="sun">Switch to the dark theme</span><svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg><span class="moon">Switch to the light theme</span></button>
      <h1>${escapeHtml(PAGE_TITLE)}</h1>
      <p class="subtitle">${escapeHtml(PAGE_SUBTITLE)}</p>
      <div class="username">@${escapeHtml(username)}</div>
      ${statsHtml}`;
  
  // Link the footer to the repository that built the page (GitHub Actions sets GITHUB_REPOSITORY)
  const sourceName = process.env.GITHUB_REPOSITORY || 'VasilyAssistant/git-history-timeline';
  const sourceUrl = `https://github.com/${escapeHtml(sourceName)}`;

  // Footer content (skip in embed mode)
  const footerContent = embed ? '' : `
    <footer>
      <p>Public data only. Counted by merge date, UTC.</p>
      <p>Source: <a href="${sourceUrl}">${escapeHtml(sourceName)}</a>, a fork of <a href="https://github.com/kibotu/git-history-timeline">kibotu/git-history-timeline</a></p>
      <p>Updated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC</p>
    </footer>`;
  
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate">
  <meta http-equiv="Pragma" content="no-cache">
  <meta http-equiv="Expires" content="0">
  <title>${escapeHtml(PAGE_TITLE)}</title>
  <style>
    :root {
      --bg-primary: #0d1117;
      --bg-secondary: #161b22;
      --bg-tertiary: #21262d;
      --text-primary: #f0f6fc;
      --text-secondary: #8b949e;
      --text-muted: #6e7681;
      --border-color: #30363d;
      --accent: #58a6ff;
      
      /* Contribution colors - visible on dark background */
      --level-0: #21262d;
      --level-1: #0e4429;
      --level-2: #006d32;
      --level-3: #26a641;
      --level-4: #39d353;
      
      --cell-size: 11px;
      --cell-gap: 3px;
      --cell-radius: 2px;
    }

    @media (prefers-color-scheme: light) {
      :root {
        --bg-primary: #ffffff;
        --bg-secondary: #f6f8fa;
        --bg-tertiary: #eaeef2;
        --text-primary: #1f2328;
        --text-secondary: #656d76;
        --text-muted: #57606a;
        --border-color: #d0d7de;
        --accent: #0969da;

        --level-0: #ebedf0;
        --level-1: #9be9a8;
        --level-2: #40c463;
        --level-3: #30a14e;
        --level-4: #216e39;
      }
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    html {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
    }

    body {
      background: var(--bg-primary);
      color: var(--text-primary);
      line-height: 1.5;
      min-height: ${embed ? 'auto' : '100vh'};
      padding: 1rem;
    }

    .container {
      max-width: 900px;
      margin: 0 auto;
    }

    /* The button for the theme: a sun in the light theme, a moon in the dark one. */
    .theme { position: absolute; display: grid; flex: none; place-items: center; width: 40px; height: 40px; padding: 0;
      border: 0; border-radius: 50%; background: none; color: inherit; cursor: pointer; }
    .theme:hover { background: color-mix(in srgb, currentColor 12%, transparent); }
    .theme:focus-visible { outline: 2px solid currentColor; }
    .theme svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .theme span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .theme .moon { display: none; }
    @media (prefers-color-scheme: dark) {
      .theme .moon { display: block; }
      .theme .sun { display: none; }
    }
    .container { position: relative; }
    .container .theme { top: -0.25rem; right: 0; }
    header h1 { padding: 0 2.5rem; }

    /* Header */
    header {
      text-align: center;
      padding: 1.5rem 0 2rem;
      margin-bottom: 1.5rem;
      border-bottom: 1px solid var(--border-color);
    }

    h1 {
      font-size: 1.75rem;
      font-weight: 700;
      margin-bottom: 0.25rem;
      color: var(--text-primary);
    }

    .subtitle {
      font-size: 0.95rem;
      color: var(--text-secondary);
      margin-bottom: 0.5rem;
    }

    .username {
      font-family: 'SF Mono', Monaco, Menlo, Consolas, monospace;
      font-size: 1rem;
      color: var(--accent);
      margin-bottom: 0.75rem;
    }

    .stats {
      display: flex;
      justify-content: center;
      gap: 1.25rem;
      color: var(--text-secondary);
      font-size: 0.85rem;
    }

    .stat {
      display: flex;
      align-items: center;
      gap: 0.3rem;
    }

    .stat-value {
      font-weight: 600;
      color: var(--text-primary);
      font-family: 'SF Mono', Monaco, Menlo, Consolas, monospace;
    }

    /* Timeline with vertical line */
    .timeline {
      position: relative;
      padding-left: 1.5rem;
    }

    .timeline::before {
      content: '';
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: 2px;
      background: linear-gradient(to bottom, var(--accent), var(--level-3), var(--border-color));
      border-radius: 1px;
    }

    /* Year section */
    .year-section {
      position: relative;
      margin-bottom: 2.5rem;
    }

    .year-section::before {
      content: '';
      position: absolute;
      left: -1.5rem;
      top: 0.5rem;
      width: 10px;
      height: 10px;
      background: var(--bg-primary);
      border: 2px solid var(--accent);
      border-radius: 50%;
      transform: translateX(-50%);
    }

    .year-header {
      display: flex;
      align-items: baseline;
      gap: 0.6rem;
      margin-bottom: 0.75rem;
    }
    
    /* Align year header with the left edge of the centered graph container */
    .year-section {
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    
    .year-section .year-header {
      align-self: flex-start;
    }

    .year-title {
      font-size: 1.25rem;
      font-weight: 600;
      color: var(--text-primary);
      font-family: 'SF Mono', Monaco, Menlo, Consolas, monospace;
    }

    .year-count {
      font-size: 0.85rem;
      color: var(--text-secondary);
    }

    /* Contribution graph - centered, fit content */
    .graph-container {
      background: var(--bg-secondary);
      border: 1px solid var(--border-color);
      border-radius: 6px;
      padding: 0.75rem;
      display: table; /* Shrink to fit content */
      margin: 0 auto; /* Center horizontally */
    }

    .graph {
      display: flex;
      flex-direction: column;
      gap: 0;
    }

    .months-row {
      display: flex;
      margin-left: 28px;
      gap: var(--cell-gap);
      margin-bottom: 4px;
    }

    .month-label {
      font-size: 0.7rem;
      color: var(--text-muted);
      font-family: 'SF Mono', Monaco, Menlo, Consolas, 'Liberation Mono', 'Courier New', monospace;
    }

    .graph-body {
      display: flex;
      gap: 0;
    }

    .day-labels {
      display: flex;
      flex-direction: column;
      gap: var(--cell-gap);
      margin-right: 4px;
      width: 24px;
      flex-shrink: 0;
    }

    .day-label {
      height: var(--cell-size);
      font-size: 0.65rem;
      color: var(--text-muted);
      font-family: 'SF Mono', Monaco, Menlo, Consolas, 'Liberation Mono', 'Courier New', monospace;
      display: flex;
      align-items: center;
      visibility: hidden;
    }

    /* Only show Mon, Wed, Fri labels (indices 1, 3, 5) */
    .day-label:nth-child(2),
    .day-label:nth-child(4),
    .day-label:nth-child(6) {
      visibility: visible;
    }

    .weeks {
      display: flex;
      gap: var(--cell-gap);
    }

    .week {
      display: flex;
      flex-direction: column;
      gap: var(--cell-gap);
    }

    .day {
      width: var(--cell-size);
      height: var(--cell-size);
      border-radius: var(--cell-radius);
      background: var(--level-0);
      cursor: pointer;
      transition: transform 0.1s ease, box-shadow 0.1s ease;
      position: relative;
    }

    .day:hover {
      transform: scale(1.3);
      z-index: 10;
      box-shadow: 0 0 6px rgba(88, 166, 255, 0.4);
    }

    .day.outside {
      background: transparent;
      cursor: default;
    }

    .day.outside:hover {
      transform: none;
      box-shadow: none;
    }

    .day.level-1 { background: var(--level-1); }
    .day.level-2 { background: var(--level-2); }
    .day.level-3 { background: var(--level-3); }
    .day.level-4 { background: var(--level-4); }

    .day:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }

    /* Day popover - built with DOM methods from the day-items data */
    .popover {
      position: fixed;
      top: 0;
      left: 0;
      background: var(--bg-tertiary);
      color: var(--text-primary);
      padding: 0.5rem 0.65rem;
      border-radius: 6px;
      font-size: 0.75rem;
      line-height: 1.4;
      border: 1px solid var(--border-color);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
      z-index: 9999;
      max-width: 360px;
      overflow-y: auto;
      overscroll-behavior: contain;
    }

    .popover[hidden] {
      display: none;
    }

    .popover-head {
      font-family: 'SF Mono', Monaco, Menlo, Consolas, 'Liberation Mono', 'Courier New', monospace;
      color: var(--text-secondary);
    }

    .popover-head strong {
      color: var(--text-primary);
      font-weight: 600;
    }

    .popover-repo {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      margin-top: 0.4rem;
      font-weight: 600;
      color: var(--text-primary);
    }

    .popover-repo-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }

    .popover-repo-count {
      flex-shrink: 0;
      color: var(--text-secondary);
      font-variant-numeric: tabular-nums;
    }

    .popover ul {
      list-style: none;
    }

    .popover li {
      display: flex;
      gap: 0.35rem;
      padding-left: 0.15rem;
      min-width: 0;
    }

    .popover-kind {
      flex-shrink: 0;
      color: var(--text-muted);
      font-family: 'SF Mono', Monaco, Menlo, Consolas, 'Liberation Mono', 'Courier New', monospace;
      font-size: 0.65rem;
      line-height: 1.6;
    }

    .popover li a,
    .popover li span.popover-title {
      color: var(--accent);
      text-decoration: none;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }

    .popover li span.popover-title {
      color: var(--text-primary);
    }

    .popover li a:hover,
    .popover li a:focus-visible {
      text-decoration: underline;
    }

    .popover-more {
      margin-top: 0.35rem;
      color: var(--text-secondary);
    }

    /* Legend */
    .legend {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 0.35rem;
      margin-top: 0.5rem;
      font-size: 0.65rem;
      color: var(--text-muted);
    }

    .legend-cells {
      display: flex;
      gap: 2px;
    }

    .legend-cell {
      width: var(--cell-size);
      height: var(--cell-size);
      border-radius: var(--cell-radius);
    }

    /* Per-repository breakdown */
    .repos {
      margin-bottom: 2rem;
      padding: 1rem;
      background: var(--bg-secondary);
      border: 1px solid var(--border-color);
      border-radius: 6px;
    }

    .repos h2 {
      font-size: 1rem;
      font-weight: 600;
      color: var(--text-primary);
      margin-bottom: 0.75rem;
    }

    .repo-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 0.25rem 1rem;
      padding: 0.4rem 0;
      font-size: 0.875rem;
      color: var(--text-secondary);
    }

    .repo-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--text-primary);
    }

    .repo-name a {
      color: var(--accent);
      text-decoration: none;
    }

    .repo-name a:hover {
      text-decoration: underline;
    }

    .repo-count {
      font-variant-numeric: tabular-nums;
    }

    .repo-bar {
      grid-column: 1 / -1;
      height: 4px;
      background: var(--level-0);
      border-radius: 2px;
      overflow: hidden;
    }

    .repo-bar span {
      display: block;
      height: 100%;
      background: var(--level-3);
    }

    /* Footer */
    footer {
      text-align: center;
      padding: 3rem 0;
      color: var(--text-muted);
      font-size: 0.875rem;
      border-top: 1px solid var(--border-color);
      margin-top: 2rem;
    }

    footer a {
      color: var(--accent);
      text-decoration: none;
    }

    footer a:hover {
      text-decoration: underline;
    }

    /* Responsive - Calculate cell size to fit 52 weeks */
    /* Formula: (screen - padding - dayLabels) / 52 weeks / (cell + gap) */
    
    @media (max-width: 800px) {
      :root {
        --cell-size: 10px;
        --cell-gap: 2px;
      }
      
      body { padding: 0.75rem; }
      
      .timeline { padding-left: 1.25rem; }
      .year-section::before { left: -1.25rem; width: 8px; height: 8px; }
      
      h1 { font-size: 1.5rem; }
      header { padding: 1rem 0 1.5rem; margin-bottom: 1rem; }
    }

    @media (max-width: 650px) {
      :root {
        --cell-size: 8px;
        --cell-gap: 2px;
      }
      
      body { padding: 0.5rem; }
      
      .timeline { padding-left: 1rem; }
      .timeline::before { width: 1px; }
      .year-section::before { left: -1rem; width: 6px; height: 6px; }
      .year-section { margin-bottom: 1.5rem; }
      
      h1 { font-size: 1.25rem; }
      .username { font-size: 0.9rem; }
      .stats { gap: 0.75rem; font-size: 0.75rem; flex-wrap: wrap; }
      
      .year-title { font-size: 1rem; }
      .year-count { font-size: 0.75rem; }
      
      .graph-container { padding: 0.5rem; }
      .day-labels { width: 16px; margin-right: 2px; }
      .day-label { font-size: 0.45rem; }
      .months-row { margin-left: 18px; }
      .month-label { font-size: 0.5rem; }
      .legend { font-size: 0.55rem; }
      
      footer { padding: 0.75rem 0; font-size: 0.65rem; }
    }

    @media (max-width: 520px) {
      :root {
        --cell-size: 6px;
        --cell-gap: 1px;
      }
      
      .timeline { padding-left: 0; }
      .timeline::before { display: none; }
      .year-section::before { display: none; }
      
      .day-labels { width: 12px; }
      .months-row { margin-left: 14px; }
      .legend { font-size: 0.5rem; }
    }

    @media (max-width: 400px) {
      :root {
        --cell-size: 5px;
        --cell-gap: 1px;
      }
      
      .day-labels { display: none; }
      .months-row { margin-left: 0; }
      .legend { font-size: 0.45rem; }
    }

    @media (max-width: 340px) {
      :root {
        --cell-size: 4px;
        --cell-gap: 1px;
      }
      
      .months-row { display: none; }
      .graph-container { padding: 0.3rem; }
    }
  </style>
  <script>
    // The theme follows the system until the visitor picks the other one; picking the theme of the system again forgets the choice.
    (function () {
      var system = matchMedia("(prefers-color-scheme: dark)"), chosen = null, original = new Map();
      try { chosen = localStorage.getItem("theme"); } catch (e) {}
      // ?theme=light or ?theme=dark, for a page inside another one, wins over the stored choice.
      var asked = new URLSearchParams(location.search).get("theme");
      if (asked === "light" || asked === "dark") chosen = asked;
      if (chosen !== "light" && chosen !== "dark") chosen = null;
      function shown() { return chosen || (system.matches ? "dark" : "light"); }
      // The media query of a style rule, a picture or a meta element, answered by the choice instead of the system.
      function answer(owner, media, put) {
        if (!original.has(owner)) original.set(owner, media);
        media = original.get(owner);
        if (!/prefers-color-scheme/.test(media)) return;
        put(!chosen ? media : media.replace(/\\(prefers-color-scheme:\\s*(\\w+)\\)/g, function (all, theme) {
          return theme === chosen ? "(min-width: 0px)" : "(max-width: 0px)";
        }));
      }
      function paint() {
        document.documentElement.style.colorScheme = chosen || "";
        [].forEach.call(document.styleSheets, function (sheet) {
          [].forEach.call(sheet.cssRules, function (rule) {
            if (rule.media) answer(rule, rule.media.mediaText, function (media) { rule.media.mediaText = media; });
          });
        });
        document.querySelectorAll("source[media], meta[media]").forEach(function (element) {
          answer(element, element.media, function (media) { if (element.media !== media) element.media = media; });
        });
      }
      paint();
      document.addEventListener("DOMContentLoaded", function () {
        paint();
        var button = document.querySelector(".theme");
        if (!button) return;
        function name() { button.title = button.innerText.trim(); }
        button.addEventListener("mouseenter", name);
        button.addEventListener("click", function () {
          var next = shown() === "dark" ? "light" : "dark";
          chosen = next === (system.matches ? "dark" : "light") ? null : next;
          try { if (chosen) localStorage.setItem("theme", chosen); else localStorage.removeItem("theme"); } catch (e) {}
          paint();
          name();
        });
      });
    })();
  </script>
</head>
<body>
  <div class="container">
    <header>${headerContent}
    </header>

${renderRepos(commits.repos || [], totalCommits)}
    <div class="timeline">
      ${yearSections}
    </div>
${footerContent}
  </div>

  <!-- Day popover, filled from the day-items data -->
  <div class="popover" id="popover" hidden></div>
  <script type="application/json" id="day-items">${dayItemsJson(commits.itemsByDate)}</script>

  <script>
    // Day popover: date, count, then the day's items grouped by repository
    const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const KIND_LABELS = { pr: 'PR', commit: 'commit' };
    const dayItems = JSON.parse(document.getElementById('day-items').textContent);
    const popover = document.getElementById('popover');
    let popoverCell = null;
    let hideTimer = null;

    function formatDay(date) {
      const [y, m, d] = date.split('-');
      return MONTH_NAMES[parseInt(m, 10) - 1] + ' ' + parseInt(d, 10) + ', ' + y;
    }

    function el(tag, className, text) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    }

    function fillPopover(cell) {
      const date = cell.dataset.date;
      const count = parseInt(cell.dataset.count, 10) || 0;
      const groups = dayItems[date] || [];
      popover.replaceChildren();

      const head = el('div', 'popover-head');
      if (count === 0) {
        head.textContent = 'No contributions on ' + formatDay(date);
      } else {
        head.append(el('strong', '', count.toLocaleString('en-US') + (count === 1 ? ' contribution' : ' contributions')),
          ' on ' + formatDay(date));
      }
      popover.append(head);

      let shown = 0;
      for (const [repo, repoCount, items] of groups) {
        const header = el('div', 'popover-repo');
        header.append(el('span', 'popover-repo-name', repo), el('span', 'popover-repo-count', repoCount.toLocaleString('en-US')));
        popover.append(header);
        if (items.length === 0) continue;
        const list = el('ul');
        popover.append(list);
        for (const [kind, title, url] of items) {
          shown++;
          const li = el('li');
          li.append(el('span', 'popover-kind', KIND_LABELS[kind] || kind));
          const text = title || url;
          let link;
          if (typeof url === 'string' && url.startsWith('https://github.com/')) {
            link = el('a', '', text);
            link.href = url;
            link.target = '_blank';
            link.rel = 'noopener';
          } else {
            link = el('span', 'popover-title', text);
          }
          link.title = text;
          li.append(link);
          list.append(li);
        }
      }
      if (count > shown) {
        popover.append(el('div', 'popover-more', 'and ' + (count - shown).toLocaleString('en-US') + ' more'));
      }
    }

    function placePopover(cell) {
      const margin = 8;
      const gap = 6;
      // clientWidth/clientHeight exclude scrollbars, unlike innerWidth/innerHeight
      const viewWidth = document.documentElement.clientWidth;
      const viewHeight = document.documentElement.clientHeight;
      const rect = cell.getBoundingClientRect();
      popover.style.maxHeight = '';
      popover.style.maxWidth = Math.min(360, viewWidth - 2 * margin) + 'px';
      const width = popover.offsetWidth;
      const height = popover.offsetHeight;
      const above = rect.top - gap - margin;
      const below = viewHeight - rect.bottom - gap - margin;
      let top;
      if (height <= above) {
        top = rect.top - gap - height;
      } else if (height <= below) {
        top = rect.bottom + gap;
      } else if (above >= below) {
        popover.style.maxHeight = above + 'px';
        top = margin;
      } else {
        popover.style.maxHeight = below + 'px';
        top = rect.bottom + gap;
      }
      let left = rect.left + rect.width / 2 - width / 2;
      left = Math.max(margin, Math.min(left, viewWidth - width - margin));
      popover.style.left = left + 'px';
      popover.style.top = top + 'px';
    }

    function showPopover(cell) {
      clearTimeout(hideTimer);
      if (popoverCell !== cell || popover.hidden) {
        popoverCell = cell;
        fillPopover(cell);
        popover.hidden = false;
      }
      placePopover(cell);
    }

    function hidePopover() {
      clearTimeout(hideTimer);
      popover.hidden = true;
      popoverCell = null;
    }

    // A short delay lets the pointer travel from the square into the popover
    function scheduleHide() {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        // Keyboard focus inside the popover keeps it open; a link focused by a mouse click does not.
        // While the window is in the background (e.g. a link opened a tab) it stays as it was.
        if (!document.hasFocus()) return;
        const active = document.activeElement;
        if (!(popover.contains(active) && active.matches(':focus-visible'))) hidePopover();
      }, 250);
    }

    function dayCell(target) {
      return target instanceof Element ? target.closest('.day[data-date]') : null;
    }

    document.addEventListener('mouseover', (e) => {
      const cell = dayCell(e.target);
      if (cell) showPopover(cell);
    });
    document.addEventListener('mouseout', (e) => {
      if (dayCell(e.target) && !dayCell(e.relatedTarget)) scheduleHide();
    });
    popover.addEventListener('mouseenter', () => clearTimeout(hideTimer));
    popover.addEventListener('mouseleave', scheduleHide);

    // Keyboard focus and taps open it too
    document.addEventListener('focusin', (e) => {
      const cell = dayCell(e.target);
      if (cell) showPopover(cell);
      else if (popover.contains(e.target)) clearTimeout(hideTimer);
    });
    document.addEventListener('focusout', (e) => {
      if (dayCell(e.target) || popover.contains(e.target)) {
        const next = e.relatedTarget;
        if (!next || !(popover.contains(next) || dayCell(next))) scheduleHide();
      }
    });
    document.addEventListener('click', (e) => {
      const cell = dayCell(e.target);
      if (cell) showPopover(cell);
      else if (!popover.contains(e.target)) hidePopover();
    });
    function popoverLinks() {
      return [...popover.querySelectorAll('a[href]')];
    }

    document.addEventListener('keydown', (e) => {
      const dayTarget = dayCell(e.target);
      // Enter or Space opens the focused day's popover, e.g. after Escape or after hovering another day
      if (dayTarget && (popover.hidden || popoverCell !== dayTarget) && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        showPopover(dayTarget);
        return;
      }
      if (popover.hidden) return;
      const inPopover = popover.contains(document.activeElement);
      if (e.key === 'Escape') {
        // Return focus first: focusing the cell shows the same popover, then it closes
        const cell = popoverCell;
        if (inPopover && cell) cell.focus();
        hidePopover();
        return;
      }
      const cell = dayTarget;
      if (cell && cell === popoverCell && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) {
        // Move from the day into its links
        const links = popoverLinks();
        if (links.length > 0) {
          e.preventDefault();
          links[0].focus();
        }
        return;
      }
      if (!inPopover) return;
      const links = popoverLinks();
      const index = links.indexOf(document.activeElement);
      if (e.key === 'Tab') {
        // Tab moves through the links; leaving them returns to the day and closes the popover.
        // Past the last link the default Tab then continues from the day in page order.
        const leaving = e.shiftKey ? index <= 0 : index === links.length - 1;
        if (!leaving) return;
        if (e.shiftKey) e.preventDefault();
        const day = popoverCell;
        if (day) day.focus();
        hidePopover();
      } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && links.length > 0) {
        // The arrow keys cycle through the links
        e.preventDefault();
        const step = e.key === 'ArrowUp' ? links.length - 1 : 1;
        links[(index + step) % links.length].focus();
      }
    });
    window.addEventListener('resize', () => { if (popoverCell) placePopover(popoverCell); });
    window.addEventListener('scroll', () => { if (popoverCell) placePopover(popoverCell); }, { passive: true });

    ${embed ? `
    // Auto-resize for embed mode
    function sendHeight() {
      const height = document.documentElement.scrollHeight;
      window.parent.postMessage({ type: 'resize', height: height }, '*');
    }

    // Send height on load and when content changes
    window.addEventListener('load', sendHeight);
    window.addEventListener('resize', sendHeight);
    
    // Send initial height
    sendHeight();
    
    // Observe DOM changes and send height updates
    const observer = new ResizeObserver(sendHeight);
    observer.observe(document.body);
    ` : ''}
  </script>
</body>
</html>`;
}

/**
 * Render a single year section
 */
function renderYear(year, commits) {
  const calendar = generateYearCalendar(year, commits.byYear, commits.yearMaxDaily);
  const yearTotal = commits.yearTotals[year] || 0;
  
  // Generate month labels
  const monthLabels = generateMonthLabels(calendar, year);
  
  // Generate weeks
  const weeksHtml = calendar.map(week => {
    const daysHtml = week.map(day => {
      if (!day.inYear) {
        return '<div class="day outside"></div>';
      }
      
      const label = day.count === 0
        ? `No contributions on ${formatDate(day.date)}`
        : `${plural(day.count, 'contribution')} on ${formatDate(day.date)}`;
      // Active days are focusable so keyboard users can open their popover
      const focus = day.count > 0 ? ' tabindex="0" role="button"' : '';

      return `<div class="day level-${day.level}" data-date="${day.date}" data-count="${day.count}" aria-label="${label}"${focus}></div>`;
    }).join('');
    
    return `<div class="week">${daysHtml}</div>`;
  }).join('');
  
  // Day labels
  const dayLabelsHtml = DAYS.map(d => `<div class="day-label">${d}</div>`).join('');

  return `
    <div class="year-section">
      <div class="year-header">
        <span class="year-title">${year}</span>
        <span class="year-count">${plural(yearTotal, 'contribution')}</span>
      </div>
      <div class="graph-container">
        <div class="graph">
          <div class="months-row">${monthLabels}</div>
          <div class="graph-body">
            <div class="day-labels">${dayLabelsHtml}</div>
            <div class="weeks">${weeksHtml}</div>
          </div>
        </div>
        <div class="legend">
          <span>Less</span>
          <div class="legend-cells">
            <div class="legend-cell" style="background: var(--level-0)"></div>
            <div class="legend-cell" style="background: var(--level-1)"></div>
            <div class="legend-cell" style="background: var(--level-2)"></div>
            <div class="legend-cell" style="background: var(--level-3)"></div>
            <div class="legend-cell" style="background: var(--level-4)"></div>
          </div>
          <span>More</span>
        </div>
      </div>
    </div>`;
}

/**
 * Generate month labels positioned above the correct weeks
 */
function generateMonthLabels(calendar, year) {
  const labels = [];
  let lastMonth = -1;
  
  calendar.forEach((week, weekIndex) => {
    // Find the first day of the year in this week
    const yearDay = week.find(d => d.inYear);
    if (yearDay) {
      const month = parseInt(yearDay.date.split('-')[1]) - 1;
      if (month !== lastMonth) {
        // Calculate approximate width for positioning
        const width = `calc(${weekIndex} * (var(--cell-size) + var(--cell-gap)))`;
        labels.push(`<span class="month-label" style="position: absolute; left: ${width}">${MONTHS[month]}</span>`);
        lastMonth = month;
      }
    }
  });
  
  // Wrap in relative container
  return `<div style="position: relative; height: 1rem; width: calc(${calendar.length} * (var(--cell-size) + var(--cell-gap)))">${labels.join('')}</div>`;
}

/**
 * Render the per-repository breakdown
 */
function renderRepos(repos, totalCommits) {
  if (repos.length === 0) return '';
  const max = repos[0].count;
  const rows = repos.map(repo => {
    const name = `<a href="https://github.com/${escapeHtml(repo.name)}">${escapeHtml(repo.name)}</a>`;
    const share = totalCommits > 0 ? Math.round((repo.count / totalCommits) * 100) : 0;
    const width = max > 0 ? ((repo.count / max) * 100).toFixed(1) : 0;
    return `
      <div class="repo-row">
        <span class="repo-name">${name}</span>
        <span class="repo-count">${repo.count.toLocaleString()} · ${share}%</span>
        <div class="repo-bar"><span style="width: ${width}%"></span></div>
      </div>`;
  }).join('');
  return `
    <section class="repos">
      <h2>Public repositories</h2>${rows}
    </section>`;
}

/** Most items listed in one day's popover; the rest are summed as "and N more" */
const POPOVER_ITEMS = 10;

/**
 * Per-day popover data as JSON for a script element:
 * date -> [[repo, repoCount, [[kind, title, url], ...]], ...], busiest repository first.
 * Every repository is listed with its count; the item slots are shared round-robin,
 * so each repository gets one item before any gets a second.
 * "<" is escaped so the data cannot close the script element.
 */
function dayItemsJson(itemsByDate = {}) {
  const data = {};
  for (const [date, items] of Object.entries(itemsByDate)) {
    const groups = [];
    const byRepo = new Map();
    for (const item of items) {
      if (!byRepo.has(item.repo)) {
        const group = [item.repo, 0, []];
        byRepo.set(item.repo, { group, items: [] });
        groups.push(group);
      }
      const entry = byRepo.get(item.repo);
      entry.group[1]++;
      entry.items.push(item);
    }
    const entries = [...byRepo.values()];
    let slots = POPOVER_ITEMS;
    for (let round = 0; slots > 0; round++) {
      let added = false;
      for (const entry of entries) {
        if (slots === 0) break;
        const item = entry.items[round];
        if (!item) continue;
        entry.group[2].push([item.type, item.title, item.url]);
        slots--;
        added = true;
      }
      if (!added) break;
    }
    data[date] = groups;
  }
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Format date for tooltip
 */
function formatDate(dateStr) {
  const date = new Date(dateStr + 'T00:00:00Z');
  const month = MONTHS[date.getUTCMonth()];
  const day = date.getUTCDate();
  const year = date.getUTCFullYear();
  return `${month} ${day}, ${year}`;
}
