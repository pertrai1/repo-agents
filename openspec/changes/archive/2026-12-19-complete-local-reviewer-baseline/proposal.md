# Proposal

## Why

`review-pr` currently builds the same demo diff for every pull request and returns `NOT_IMPLEMENTED`. Because the demo already contains a fake Stripe key, it cannot prove that GitHub access, model authentication, or review of the requested changes works.

## What Changes

- Complete [reviewer Steps 0–1](../../../../docs/reviewer/requirements.md#setup-and-local-baseline-steps-01) by documenting an Actions-enabled fixture repository, both PR numbers, expected outcomes, and a direct check of the main PR's patches.
- Keep `review-pr --owner <owner> --repo <repo> --pr <number>` and the existing environment variables. Retrieve the requested patches and send them with the default guidelines to one model. Leave GitHub unchanged.
- **BREAKING** for consumers of the demo JSON: print the model's review text on stdout. Report failures on stderr with a nonzero exit and no successful review.
- Record a live review identifying the fake secret, a run with an invalid model key, and the baseline's limitations before workflow automation.

## Capabilities

### New Capabilities

- `local-pr-review`: Review a specified GitHub pull request from the terminal, with repeatable fixture checks and visible failures.

### Modified Capabilities

## Impact

Implementation touches `src/cli.ts`, review and prompt construction, new GitHub and model clients, tests, setup docs, and reviewer tracker items 1.0 and 2.0. Live runs send patch content to the configured model and may incur charges. No new dependency, review workflow, publishing path, maintainer service, or provider comparison is proposed.
