/**
 * Git History Timeline
 *
 * Fetches public contributions (merged pull requests and direct commits) for
 * GitHub authors, then generates a contribution timeline.
 */

import dotenv from 'dotenv';

// Load .env file, overriding any existing environment variables
dotenv.config({ override: true });
import { fetchContributions } from './fetch.js';
import { aggregateCommits } from './aggregate.js';
import { renderTimeline, renderTimelineEmbed } from './render.js';
import { buildWidgetData } from './extract-widget-data.js';
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CACHE_FILE = join(__dirname, '..', '.cache', 'contributions.json');
const OUTPUT_FILE = join(__dirname, '..', 'dist', 'index.html');
const OUTPUT_EMBED_FILE = join(__dirname, '..', 'dist', 'index-embed.html');
const WIDGET_DATA_FILE = join(__dirname, '..', 'dist', 'widget-data.json');

// Parse command line arguments
const args = process.argv.slice(2);
const useCache = args.includes('--cached');

function listArg(name) {
  const index = args.indexOf(name);
  return index !== -1
    ? (args[index + 1] || '').split(',').map(a => a.trim()).filter(Boolean)
    : [];
}

const userIndex = args.indexOf('--user');
const targetUser = userIndex !== -1 ? args[userIndex + 1] : null;
const prAuthorsArg = listArg('--pr-authors');
const commitAuthorsArg = listArg('--authors');

/** Keep only entries verified as public */
function publicOnly(contributions) {
  return (contributions || []).filter(c => c && c.private === false && typeof c.repo === 'string');
}

async function main() {
  // Validate token
  const token = process.env.GITHUB_TOKEN;
  if (!token || token === 'ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx') {
    console.error('\x1b[31mError: GITHUB_TOKEN not configured\x1b[0m');
    console.error('\nAdd your GitHub token to .env:');
    console.error('  GITHUB_TOKEN=ghp_your_actual_token_here');
    process.exit(1);
  }

  let username = targetUser;
  if (!username && !useCache) {
    const response = await fetch('https://api.github.com/user', {
      headers: { 'Authorization': `Bearer ${token}`, 'User-Agent': 'git-history-timeline' }
    });
    if (!response.ok) {
      throw new Error(`Cannot read the token user (${response.status}); pass --user <login>`);
    }
    username = (await response.json()).login;
  }
  const prAuthors = prAuthorsArg.length > 0 ? prAuthorsArg : [username];
  const commitAuthors = commitAuthorsArg.length > 0 ? commitAuthorsArg : [username];
  const cacheKey = JSON.stringify({ version: 'public-contributions-v2', username, prAuthors, commitAuthors });

  let contributions;

  if (useCache && existsSync(CACHE_FILE)) {
    console.log('📦 Loading from cache...');
    const cached = JSON.parse(readFileSync(CACHE_FILE, 'utf-8'));
    if (targetUser && cached.key !== cacheKey) {
      throw new Error('Cache was built for other authors or by an older version; run without --cached');
    }
    contributions = publicOnly(cached.contributions);
    username = cached.username;
    console.log(`   Found ${contributions.length} cached contributions for @${username}`);
  } else {
    console.log(`👤 Fetching public contributions for @${username}`);
    console.log(`   Pull request authors: ${prAuthors.join(', ')}`);
    console.log(`   Commit authors: ${commitAuthors.join(', ')}`);

    contributions = publicOnly(await fetchContributions(token, { prAuthors, commitAuthors }));

    mkdirSync(dirname(CACHE_FILE), { recursive: true });
    writeFileSync(CACHE_FILE, JSON.stringify({ key: cacheKey, username, contributions }, null, 2));
    console.log('\n💾 Cached contribution data for faster reruns');
  }

  if (contributions.length === 0) {
    console.log('\n⚠️  No contributions found');
  }

  // Aggregate by date
  console.log('\n📊 Aggregating contributions by date...');
  const aggregated = aggregateCommits(contributions);
  const total = aggregated.total;
  console.log(`   ${total.toLocaleString()} contributions in ${aggregated.repoCount} public repositories`);

  // Render HTML
  console.log('\n🎨 Generating timeline...');
  const renderData = {
    username,
    commits: aggregated,
    totalCommits: total,
    repoCount: aggregated.repoCount
  };

  const html = renderTimeline(renderData);
  const htmlEmbed = renderTimelineEmbed(renderData);
  const widgetData = buildWidgetData(username, aggregated);

  // Write output only after everything succeeded
  mkdirSync(dirname(OUTPUT_FILE), { recursive: true });
  writeFileSync(OUTPUT_FILE, html);
  writeFileSync(OUTPUT_EMBED_FILE, htmlEmbed);
  writeFileSync(WIDGET_DATA_FILE, JSON.stringify(widgetData, null, 2));

  console.log(`\n✅ Generated: dist/index.html`);
  console.log(`✅ Generated: dist/index-embed.html (embeddable version)`);
  console.log(`✅ Generated: dist/widget-data.json (input for npm run widget)`);
}

main().catch(err => {
  console.error('\x1b[31mError:\x1b[0m', err.message);
  process.exit(1);
});
