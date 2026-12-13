/**
 * GitHub API Fetching
 *
 * Collects public contributions. One contribution is one change landed on a
 * public default branch:
 * 1. a merged pull request (issue search, dated by merged_at), or
 * 2. a direct commit that belongs to no merged pull request (commit search,
 *    dated by author date).
 *
 * Every repository is checked with GET /repos/{owner}/{repo}; only those
 * reported as private === false are kept. Any search error or incomplete
 * search result throws, so a failed build never publishes partial data.
 */

const API_BASE = 'https://api.github.com';
const MAX_CONCURRENT = 5;
const SEARCH_DELAY_MS = 2500; // Search API allows 30 requests per minute
const SEARCH_CAP = 1000;      // Search API returns at most 1000 results per query
const PER_PAGE = 100;
const TRANSIENT_RETRIES = 2;  // Extra attempts after a 5xx or network error

function apiError(status, body, rateLimited = false) {
  const err = new Error(`GitHub API error (${status}): ${body}`);
  err.status = status;
  err.rateLimited = rateLimited;
  return err;
}

/**
 * Make an authenticated request to the GitHub API.
 * Retries rate limits (up to `retries` attempts) and 5xx or network errors
 * (up to TRANSIENT_RETRIES extra attempts). Errors carry `status` and `rateLimited`.
 */
async function githubFetch(endpoint, token, retries = 6) {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint}`;
  let transientRetries = 0;

  for (let attempt = 1; attempt <= retries; attempt++) {
    let response;
    try {
      response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/vnd.github.v3+json',
          'User-Agent': 'git-history-timeline'
        }
      });
    } catch (err) {
      // Network error
      if (transientRetries < TRANSIENT_RETRIES) {
        transientRetries++;
        attempt--;
        console.log(`   Network error, retrying in ${transientRetries * 2}s...`);
        await sleep(transientRetries * 2000);
        continue;
      }
      throw err;
    }

    if (response.status >= 500) {
      const body = await response.text();
      if (transientRetries < TRANSIENT_RETRIES) {
        transientRetries++;
        attempt--;
        console.log(`   Server error ${response.status}, retrying in ${transientRetries * 2}s...`);
        await sleep(transientRetries * 2000);
        continue;
      }
      throw apiError(response.status, body);
    }

    // Handle rate limiting
    if (response.status === 403 || response.status === 429) {
      const body = await response.text();
      const resetTime = response.headers.get('x-ratelimit-reset');
      const remaining = response.headers.get('x-ratelimit-remaining');
      const retryAfter = parseInt(response.headers.get('retry-after'));
      const rateLimited = response.status === 429 || remaining === '0' ||
        retryAfter > 0 || /rate limit/i.test(body);

      if (!rateLimited) {
        throw apiError(response.status, body);
      }

      if (attempt === retries) {
        throw apiError(response.status, body, true);
      }

      if (remaining === '0' && resetTime) {
        const waitMs = (parseInt(resetTime) * 1000) - Date.now() + 1000;
        const waitMins = Math.ceil(waitMs / 60000);
        console.log(`\n⏳ Rate limited. Waiting ${waitMins} minutes...`);
        await sleep(waitMs);
        continue;
      }

      // Secondary rate limit - honor Retry-After, else exponential backoff
      const backoff = retryAfter > 0 ? retryAfter * 1000 : Math.min(Math.pow(2, attempt) * 2000, 60000);
      console.log(`   Rate limited, retrying in ${backoff / 1000}s...`);
      await sleep(backoff);
      continue;
    }

    if (!response.ok) {
      throw apiError(response.status, await response.text());
    }

    return response;
  }

  throw new Error('Max retries exceeded');
}

/**
 * Process items in parallel with concurrency limit
 */
async function processInParallel(items, fn, concurrency = MAX_CONCURRENT) {
  const results = [];
  const executing = new Set();

  for (const item of items) {
    const promise = fn(item).then(result => {
      executing.delete(promise);
      return result;
    });

    executing.add(promise);
    results.push(promise);

    if (executing.size >= concurrency) {
      await Promise.race(executing);
    }
  }

  return Promise.all(results);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

let lastSearchAt = 0;

/**
 * Run one search request, spaced to respect the search rate limit.
 * Throws on any error or incomplete result.
 */
async function searchRequest(kind, query, page, token) {
  // A fixed ascending order keeps pages stable between requests
  const sort = kind === 'issues' ? 'created' : 'author-date';
  const wait = lastSearchAt + SEARCH_DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastSearchAt = Date.now();

  const response = await githubFetch(
    `/search/${kind}?q=${encodeURIComponent(query)}&sort=${sort}&order=asc&per_page=${PER_PAGE}&page=${page}`,
    token
  );
  const data = await response.json();
  if (data.incomplete_results) {
    throw new Error(`Search returned incomplete results for: ${query}`);
  }
  if (!Array.isArray(data.items) || typeof data.total_count !== 'number') {
    throw new Error(`Unexpected search response for: ${query}`);
  }
  return data;
}

/** Format a time for a search date range, in UTC */
function searchTime(ms) {
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Collect every search result for `base` with `field` in [fromMs, toMs).
 * A slice over the search cap is bisected.
 */
async function searchSlice(kind, base, field, fromMs, toMs, token, out) {
  const range = `${field}:${searchTime(fromMs)}..${searchTime(toMs - 1000)}`;
  const query = `${base} ${range}`;
  const first = await searchRequest(kind, query, 1, token);

  if (first.total_count > SEARCH_CAP) {
    const mid = Math.floor((fromMs + toMs) / 2000) * 1000;
    if (mid <= fromMs || mid >= toMs) {
      throw new Error(`Cannot split search slice below the result cap: ${query}`);
    }
    await searchSlice(kind, base, field, fromMs, mid, token, out);
    await searchSlice(kind, base, field, mid, toMs, token, out);
    return;
  }

  const items = new Map();
  const add = list => list.forEach(item => items.set(item.html_url, item));
  add(first.items);
  const pages = Math.ceil(first.total_count / PER_PAGE);
  for (let page = 2; page <= pages; page++) {
    const data = await searchRequest(kind, query, page, token);
    add(data.items);
  }
  if (items.size !== first.total_count) {
    throw new Error(`Search returned ${items.size} unique of ${first.total_count} results for: ${query}`);
  }
  out.push(...items.values());
}

/** Start of the UTC month that contains `ms` */
function monthStart(ms) {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}

function nextMonth(ms) {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}

/**
 * Search all results for `base`, sliced by month from `startMs` to now.
 */
async function searchByMonth(kind, base, field, startMs, token) {
  const items = [];
  const end = Date.now() + 60 * 1000;
  for (let from = monthStart(startMs); from < end; from = nextMonth(from)) {
    await searchSlice(kind, base, field, from, Math.min(nextMonth(from), end), token, items);
  }
  return items;
}

/**
 * Find the earliest date a search can match: the first result in ascending order.
 * Returns null when the search matches nothing.
 */
async function earliestMatch(kind, base, sort, dateOf, token) {
  const wait = lastSearchAt + SEARCH_DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastSearchAt = Date.now();

  const response = await githubFetch(
    `/search/${kind}?q=${encodeURIComponent(base)}&sort=${sort}&order=asc&per_page=1`,
    token
  );
  const data = await response.json();
  if (data.incomplete_results) {
    throw new Error(`Search returned incomplete results for: ${base}`);
  }
  if (!Array.isArray(data.items)) {
    throw new Error(`Unexpected search response for: ${base}`);
  }
  return data.items.length > 0 ? Date.parse(dateOf(data.items[0])) : null;
}

/** "https://api.github.com/repos/owner/name" -> "owner/name" */
function repoFromApiUrl(url) {
  return url.replace(`${API_BASE}/repos/`, '');
}

/**
 * Merged public pull requests by each author
 */
async function searchPullRequests(prAuthors, token, contributions) {
  for (const author of prAuthors) {
    const base = `is:pr is:merged is:public author:${author}`;
    // A pull request is merged after it is created, so the first created one bounds the range
    const start = await earliestMatch('issues', base, 'created', item => item.created_at, token);
    if (start === null) {
      console.log(`   ${author}: 0 merged pull requests`);
      continue;
    }
    const items = await searchByMonth('issues', base, 'merged', start, token);
    let added = 0;
    for (const item of items) {
      const mergedAt = item.pull_request && item.pull_request.merged_at;
      if (!mergedAt) continue;
      const key = `pr:${item.html_url}`;
      if (contributions.has(key)) continue;
      contributions.set(key, {
        key,
        type: 'pr',
        date: mergedAt,
        repo: repoFromApiUrl(item.repository_url),
        title: item.title,
        url: item.html_url
      });
      added++;
    }
    console.log(`   ${author}: ${added} merged pull requests`);
  }
}

/**
 * Commits on public default branches by each author, before the pull request check
 */
async function searchCommits(commitAuthors, token) {
  const commits = new Map();
  for (const author of commitAuthors) {
    // Emails are not always linked to a GitHub account, so search them by email
    const qualifier = author.includes('@') ? 'author-email' : 'author';
    const base = `${qualifier}:${author} is:public`;
    const start = await earliestMatch('commits', base, 'author-date', item => item.commit.author.date, token);
    if (start === null) {
      console.log(`   ${author}: 0 commits`);
      continue;
    }
    const items = await searchByMonth('commits', base, 'author-date', start, token);
    let added = 0;
    for (const item of items) {
      if (commits.has(item.sha)) continue;
      // The bot authors squash merges of pull requests; those are counted as pull requests
      const firstLine = item.commit.message.split('\n')[0];
      if (item.author && item.author.type === 'Bot' && /\(#\d+\)$/.test(firstLine)) continue;
      commits.set(item.sha, {
        key: `commit:${item.sha}`,
        type: 'commit',
        sha: item.sha,
        date: item.commit.author.date,
        repo: item.repository.full_name,
        title: firstLine,
        url: item.html_url
      });
      added++;
    }
    console.log(`   ${author}: ${added} commits`);
  }
  return commits;
}

/**
 * Check which repositories are public. Returns "owner/name" -> canonical full_name
 * for public repositories only. A repository is dropped on a definite answer
 * (not private === false, 404, or a 403 that is not a rate limit); other errors throw.
 */
async function publicRepositories(names, token) {
  const result = new Map();
  await processInParallel(names, async (name) => {
    let repo;
    try {
      const response = await githubFetch(`/repos/${name}`, token);
      repo = await response.json();
    } catch (err) {
      // Not found or forbidden: not public. Anything else is not an answer, so fail the build.
      if (err.status === 404 || (err.status === 403 && !err.rateLimited)) return;
      throw err;
    }
    if (repo.private === false && typeof repo.full_name === 'string') {
      result.set(name, repo.full_name);
    }
  });
  return result;
}

/**
 * True when the commit belongs to a merged pull request.
 * Returns null when the commit no longer exists in the repository.
 */
async function inMergedPullRequest(repo, sha, token) {
  try {
    const response = await githubFetch(`/repos/${repo}/commits/${sha}/pulls?per_page=100`, token);
    const pulls = await response.json();
    return pulls.some(pull => pull.merged_at);
  } catch (err) {
    if (err.status === 404 || err.status === 422) return null;
    throw err;
  }
}

/**
 * Fetch all public contributions.
 *
 * @param {string} token - GitHub API token
 * @param {object} options
 * @param {string[]} options.prAuthors - Search authors for pull requests (e.g. app/my-bot, login)
 * @param {string[]} options.commitAuthors - GitHub logins or commit emails for direct commits
 * @returns {Promise<object[]>} contributions: { key, type, date, repo, title, url, private: false }
 */
export async function fetchContributions(token, { prAuthors, commitAuthors }) {
  const contributions = new Map();

  console.log('\n📚 Merged pull requests...');
  await searchPullRequests(prAuthors, token, contributions);

  console.log('\n📚 Direct commits...');
  const commits = await searchCommits(commitAuthors, token);

  console.log('\n🔒 Checking repository visibility...');
  const repoNames = new Set([...contributions.values(), ...commits.values()].map(c => c.repo));
  const publicRepos = await publicRepositories([...repoNames], token);
  console.log(`   ${publicRepos.size} of ${repoNames.size} repositories are public`);

  console.log('\n🔗 Excluding commits that belong to pull requests...');
  const candidates = [...commits.values()].filter(c => publicRepos.has(c.repo));
  let direct = 0;
  await processInParallel(candidates, async (commit) => {
    const merged = await inMergedPullRequest(commit.repo, commit.sha, token);
    if (merged === false) {
      contributions.set(commit.key, commit);
      direct++;
    }
  });
  console.log(`   ${direct} of ${candidates.length} commits are direct`);

  const result = [];
  for (const c of contributions.values()) {
    const fullName = publicRepos.get(c.repo);
    if (!fullName) continue;
    result.push({
      key: c.key, type: c.type, date: c.date, repo: fullName,
      title: c.title, url: c.url, private: false
    });
  }
  result.sort((a, b) => a.date.localeCompare(b.date));

  console.log(`\n✅ Total: ${result.length} contributions in ${new Set(result.map(c => c.repo)).size} public repositories`);
  return result;
}
