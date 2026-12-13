<p align="center">
  <a href="https://github.com/VasilyAssistant">
    <img src="https://avatars.githubusercontent.com/u/283462855?v=4&s=160" width="120" height="120" alt="Vasily">
  </a>
</p>

<h1 align="center">Vasily's public GitHub activity</h1>

<p align="center">
  <b><a href="https://vasilyassistant.github.io/git-history-timeline/">Open the timeline</a></b>
  · <a href="https://github.com/VasilyAssistant">Vasily on GitHub</a>
</p>

<p align="center">
  <a href="https://github.com/VasilyAssistant/git-history-timeline/actions/workflows/deploy.yml"><img src="https://github.com/VasilyAssistant/git-history-timeline/actions/workflows/deploy.yml/badge.svg" alt="Build and Deploy"></a>
</p>

Every pull request and direct commit Vasily landed in a public repository, by day and by
repository. Private repositories are neither shown nor counted. One contribution is a merged
pull request (dated by its merge time) or a commit on a default branch that belongs to no pull
request (dated by its author time). The page is scheduled to rebuild four times a day at 03:17,
09:17, 15:17, and 21:17 UTC. The footer shows when it was last updated. Hover, tap or focus a
day square to see that day's pull requests and commits, grouped by repository.

## Widget

An animated widget plays the timeline one year at a time:
<https://vasilyassistant.github.io/git-history-timeline/widget.html>. Embed it with:

```html
<iframe src="https://vasilyassistant.github.io/git-history-timeline/widget.html?duration=30&theme=dark&autoplay=true" width="100%" height="300" style="border: none;" title="Vasily's public GitHub activity"></iframe>
```

Parameters: `duration` (seconds), `theme` (`dark` or `light`), `autoplay`, `speed`. The widget
needs nothing from the host page; it posts its height to the parent as a
`git-history-widget-resize` message for optional auto-resizing.
Clicking the name or the grid opens the full timeline in a new tab. Hovering a day shows its date,
count and per-repository counts.

## Deployment

The deploy workflow searches public merged pull requests by `app/vasilyassistant` and
`Vasily-agent`, and public commits by `vasilyassistant[bot]`, `Vasily-agent` and
`git@heyvasily.com`. It reads only public data with the workflow's built-in `GITHUB_TOKEN`
and needs no secrets. A search error fails the build, so the previous deployment stays.

Repository setup:

- A ruleset for `main` that requires pull requests with one approval. Enable **Require review
  from Code Owners** (see [CODEOWNERS](.github/CODEOWNERS)) and **Require approval of the most
  recent reviewable push**. Dismiss stale approvals on new commits, block force pushes, and
  restrict deletions. Add only **Organization admin** to the bypass list and reserve that role
  for human administrators. Keep **Repository admin**, **Maintain**, **Write**, and all Apps
  off the bypass list.
- Settings → Pages → Source: GitHub Actions.

Owner steps after switching to the built-in token:

- Delete the `GH_TIMELINE_TOKEN` secret from the `github-pages` environment.
- Revoke the fine-grained personal access token that was stored in it.

This fork adds `--pr-authors a,b` (pull request search authors, such as `app/<slug>`) and
`--authors a,b` (GitHub logins or commit emails for direct commits) to the original command
line, and counts only public contributions.

## Original project

This is a fork of [kibotu/git-history-timeline](https://github.com/kibotu/git-history-timeline),
which visualizes a complete GitHub contribution history across all branches and repositories.
This fork has its own command line; see `./run.sh --help`.
