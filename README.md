<p align="center">
  <a href="https://github.com/VasilyAssistant">
    <img src="https://avatars.githubusercontent.com/u/283462855?v=4&s=160" width="120" height="120" alt="Vasily">
  </a>
</p>

<h1 align="center">Vasily's Git History Timeline</h1>

<p align="center">
  <b><a href="https://vasilyassistant.github.io/git-history-timeline/">Open the timeline</a></b>
  · <a href="https://github.com/VasilyAssistant">Vasily on GitHub</a>
</p>

<p align="center">
  <a href="https://github.com/VasilyAssistant/git-history-timeline/actions/workflows/deploy.yml"><img src="https://github.com/VasilyAssistant/git-history-timeline/actions/workflows/deploy.yml/badge.svg" alt="Build and Deploy"></a>
</p>

Every commit Vasily has made, on every branch and in every repository, with a breakdown per
repository. Private repositories appear as a single combined row, so neither their names nor their number reach the
page. The page is scheduled to rebuild four times a day at 03:17, 09:17, 15:17, and 21:17 UTC.
The footer shows when it was last updated.

## Deployment

The deploy workflow builds the page for the `VasilyAssistant` organization and the authors
`vasilyassistant[bot]` (the GitHub App that authors squash-merged pull requests),
`Vasily-agent` and `git@heyvasily.com`. It needs:

- `GH_TIMELINE_TOKEN` as an environment secret in `github-pages`. Use a fine-grained token
  with `VasilyAssistant` as the resource owner, access to all repositories, and read-only
  Contents permission. After creating the environment secret, delete any repository-level
  `GH_TIMELINE_TOKEN` and keep it absent. Workflows on any branch can read repository secrets.
- A ruleset for `main` that requires pull requests with one approval. Enable **Require review
  from Code Owners** (see [CODEOWNERS](.github/CODEOWNERS)) and **Require approval of the most
  recent reviewable push**. Dismiss stale approvals on new commits, block force pushes, and
  restrict deletions. Add only **Organization admin** to the bypass list and reserve that role
  for human administrators. Keep **Repository admin**, **Maintain**, **Write**, and all Apps
  off the bypass list.
- Settings → Pages → Source: GitHub Actions.

Secret protection also depends on the `github-pages` deployment branch policy staying limited to `main`.

This fork adds `--org <org>` (scan an organization's repositories) and `--authors a,b`
(GitHub logins or commit emails) to the original command line.

## Original project

This is a fork of [kibotu/git-history-timeline](https://github.com/kibotu/git-history-timeline),
which visualizes a complete GitHub contribution history across all branches and repositories.
See it for the full description, options and an embeddable widget.
