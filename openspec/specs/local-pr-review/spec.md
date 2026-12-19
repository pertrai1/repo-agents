# local-pr-review Specification

## Purpose

Let developers review a GitHub pull request in their terminal and verify the result against known changes without publishing anything.

## Requirements

### Requirement: Reproducible fixture setup

The setup record SHALL identify an Actions-enabled GitHub repository, two distinct pull request numbers, their expected outcomes, and evidence of authenticated access to the main pull request's changed files and patches.

#### Scenario: Main fixture is ready

- **WHEN** a developer checks the main pull request against the record
- **THEN** the changes include a fake secret, deeply nested conditionals, division guarded by a caller in another file, a lockfile, a large source change, and a test change
- **AND** direct retrieval returns a nonempty file list with patches including the fake secret's location
- **AND** the record distinguishes the expected secret finding from the guarded division, which is safe in its calling context

#### Scenario: Harmless comparison is available

- **WHEN** a developer opens the second recorded pull request
- **THEN** its only change corrects spelling and the record predicts no actionable finding

### Requirement: Local review of the requested changes

`review-pr` SHALL accept `--owner`, `--repo`, and a positive integer `--pr`, read `GITHUB_TOKEN` and `MODEL_API_KEY` from the environment, and use the requested pull request's available patches and default guidelines to obtain a model review. The command SHALL only read from GitHub, including when the review fails.

#### Scenario: Successful review

- **WHEN** GitHub returns usable patches and the model returns a nonempty review
- **THEN** the model receives the requested repository and PR number, changed paths and patches, and review guidelines including secret detection
- **AND** the command prints the model's review text to stdout and exits zero without posting a comment

#### Scenario: Only some patches are available

- **WHEN** a file lacks a usable patch but another file has one
- **THEN** the review uses the available patch and stderr names each omitted file and the reason

### Requirement: Visible failure without a misleading review

On failure the command SHALL exit nonzero, identify the failing operation on stderr, and leave review stdout empty. It SHALL keep authentication credentials out of diagnostics, review content, and the prompt.

#### Scenario: Invalid local inputs

- **WHEN** a required argument or credential is missing or the PR number is invalid
- **THEN** the command identifies the input problem before making network requests

#### Scenario: GitHub cannot supply review context

- **WHEN** retrieval fails, the response is malformed, or no nonblank patch is available
- **THEN** the command reports the retrieval or patch problem without invoking the model

#### Scenario: Model rejects the credential

- **WHEN** the provider rejects a nonempty invalid key after successful GitHub retrieval
- **THEN** the command reports model authentication failure without printing a review, a clean verdict, or the key

#### Scenario: Model supplies no review

- **WHEN** the model request fails or returns malformed or blank review content
- **THEN** the command reports a model failure without substituting a demo or successful result

### Requirement: Live baseline evidence

The baseline record SHALL include the observed results of valid and invalid credential runs on the main fixture and describe limitations before workflow automation begins.

#### Scenario: Developer validates the baseline

- **WHEN** the developer reviews the main fixture with valid credentials and repeats with only the model key invalidated
- **THEN** the first run prints a finding identifying the fake secret and its file, and the second fails visibly with no review
- **AND** neither run posts a comment
- **AND** the record describes the observed failure and limits of manual execution, single-prompt review, and diff-only context without storing credentials
