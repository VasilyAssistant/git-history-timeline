# p1 CI token hardening

## Goal
Only a workflow run from `main` can read `GH_TIMELINE_TOKEN`; the page refreshes four times a day.

## Scope
`.github/workflows/deploy.yml`, README setup notes.

## Status
In progress.

## Steps
- Build job takes the secret from environment `github-pages` (deployment branches: `main` only).
- Drop the tag-push trigger.
- Pin every action to a full commit SHA (tag as comment).
- Schedule: four runs a day.
- Least privilege: no write permissions on the job that holds the token.
- README: secret lives in the `github-pages` environment.

## Acceptance
- Workflow YAML valid (actionlint).
- No trigger runs the token step from a ref other than `main`.
- Scheduled run on `main` stays green after the operator moves the secret.
