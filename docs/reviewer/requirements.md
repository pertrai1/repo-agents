# Pull request reviewer requirements

The reviewer evaluates a GitHub pull request against configurable engineering guidelines. It produces an actionable review locally and, in the automated workflow, posts one combined comment when it finds issues.

See the [original code review challenge](../REQUIREMENTS.md) for the walkthrough and [reviewer task list](../../tasks/tasks-code-review-agent.md) for implementation tracking. The reviewer has no dependency on a maintainer service or A2A.

## Setup and local baseline (Steps 0–1)

- Use a GitHub repository with Actions enabled and a fixture with two pull requests: one with known findings and one with a harmless spelling fix. The main fixture should include a fake secret, deeply nested conditionals, a guarded division in another file's call path, a lockfile, a large changed file, and a test change. Record the pull request numbers and expected outcomes.
- Verify repository access by fetching the main fixture's changed files and patches. Configure model access and GitHub credentials through the environment.
- The local `review-pr` command takes a repository owner, repository name, and pull request number. It fetches the changed files and uses their patches and review guidelines to produce a review on standard output. The local baseline does not post to GitHub.

**Acceptance:** The main fixture yields a printed review that identifies the fake secret. An invalid model credential fails visibly without producing a successful review or posting a comment. Record the baseline's limitations before adding workflow automation.

## Workflow, review format, and publishing (Steps 2–4)

- Start with a manually dispatched GitHub Actions workflow that accepts an owner, repository name, and pull request number. Retrieve changed files and patches, plus the pull request title and description. Make the requested pull request and fetch results observable in Actions without exposing credentials.
- Use the metadata and diff as review context. Accept review guidelines as workflow and CLI input so they can be changed without editing the workflow or the prompt template.
- Return four sections in order: **Summary**, **Issues Found**, **Suggestions**, and **Verdict**. Tag each finding `CRITICAL`, `MAJOR`, or `MINOR`.
- In the publishing workflow, post the review as a single readable pull request comment when there are actionable issues. If there are none, skip posting and log why. Use Actions secrets and only the GitHub permissions necessary to read the target and post the comment.

**Acceptance:** Run the manual workflow twice and verify separate run records with the supplied inputs and expected metadata and file changes. The main fixture produces a readable comment with the fake secret tagged `CRITICAL`. A rule about excessive nesting reports the fixture's nested conditionals; removing that rule and adding a docstring rule changes the review without a workflow edit. The spelling-only fixture produces no comment and logs the reason.

## Provider portability (Step 5)

- Select the language model provider and model through configuration. Provider changes must not require changes to GitHub retrieval, review formatting, the quiet path, or publishing.
- Run the same pull request through at least three providers, including a local model, without commercial model API calls in the local run. Record token usage where available, wall-clock time, and differences in findings.

**Acceptance:** Each provider produces a usable review that catches the known fake secret, and the comparison documents quality, runtime, and available usage data.

## Automated triggers and resilience (Steps 6–7)

- Trigger automated reviews on `opened`, `reopened`, and `synchronize` pull request events. Unrelated actions such as labeling must not run a review.
- Group concurrency by repository and pull request. Cancel in-progress reviews superseded by newer commits so stale runs do not post their findings.
- Retry transient GitHub and model errors, including rate limits, with up to three attempts and increasing delays. Time out stalled model calls. Surface terminal failures in Actions and send a Slack or Discord notice with the workflow run ID and URL. A failed run must not be presented as a clean review.

**Acceptance:** A push starts a review automatically; after a burst of pushes, only the newest run completes and posts, and prior cancellations are visible. Adding a label does nothing. Exercise a transient rate limit and a terminal failure; verify retry behavior, the failure notice, and a successful run once valid inputs are restored.

## Large changes and evidence (Steps 8–9)

- Review eligible files independently and in parallel. Skip generated, vendored, and lock files, and report skipped files with their reasons. Merge results into one review with `CRITICAL` findings before `MAJOR`, then `MINOR`.
- Run language-appropriate containerized static analysis on the pull request head commit. Preserve the tool's provenance, file path, line number, rule identifier, and message where available.
- Present deterministic findings as tool results. Use the model for judgment about intent, correctness, and maintainability; it must not take credit for or contradict a verified tool result. Check the relevant revision when a claim depends on code outside the diff, or leave the claim out if it cannot be supported.

**Acceptance:** The large fixture reviews eligible files, names `uv.lock` and why it was skipped, and publishes a single severity-ordered comment. Compare runtime with the single-prompt baseline. An added lint violation appears with the correct path and line and clear tool attribution. The guarded division fixture does not produce an unsupported divide-by-zero claim.

## Out of scope for the core review

Inline comments, follow-up replies after fixes, review dashboards, historical backfills, reusable organization-wide workflows, and support for other Git hosts remain follow-up work.
