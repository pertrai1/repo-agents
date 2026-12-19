# Design

## Context

The [proposal](proposal.md) covers tracker items 1.0 and 2.0. Environment validation, defaults, argument parsing, and prompt guidelines already exist. `buildDemoRequest` supplies invented files, title, and body. The prompt builder requires those metadata fields, and the current review test expects a placeholder verdict. No client retrieves files or calls a model.

## Goals / Non-Goals

**Goals:** Keep the CLI small, make each service boundary testable offline, and validate the whole path on an approved fixture. Keep `doctor` as a local configuration check.

**Non-Goals:** PR title and body retrieval, configurable guideline inputs, structured result parsing, publishing, retries, multiple providers, file-type exclusions, and cross-file analysis belong to later steps. Actions availability is a setup check only.

## Decisions

1. **Verify the fixture independently.** Record the repository, PRs, expected findings and direct authenticated file-list check in `docs/reviewer/baseline.md`. Inspect the unchanged caller to establish the division guard as ground truth. A local sample alone cannot prove repository access. Tracker 1.2 anticipates comment permission for later work; verify that separately through permission settings. The local command needs only read access and never tests permissions by posting.
2. **Fetch real changes in `src/github/`.** Use the [GitHub PR files endpoint](https://docs.github.com/en/rest/pulls/pulls#list-pull-requests-files) with the requested coordinates, paging on the same GitHub endpoint to avoid silently reviewing only the first page. Validate each response with Zod and map filename, status and optional patch to `PullRequestFile`, aligning the status union with GitHub. Reject malformed responses. Report missing or blank patches by path and reason; stop if none remain. Include `uv.lock` when it has a patch.
3. **Build one prompt in `src/review/`.** Replace placeholder orchestration with retrieval, patch selection, `buildReviewPrompt`, and one model request. Allow absent title and body and omit those lines when unavailable. This preserves existing metadata support without introducing Step 2 requests or invented context. Keep `defaultGuidelines` and treat patch text as untrusted review material.
4. **Start with one provider in `src/llm/`.** Use the existing `openai` default and `MODEL_NAME` with the [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create). Use direct HTTP to avoid a new dependency. Reject unsupported providers before sending data. Validate the response with Zod and extract nonblank assistant text from a completed response. Reject incomplete, refused or malformed results. Keep each credential confined to its own service's authentication header.
5. **Print only a finished review.** The CLI awaits completion before emitting text. Parsing model prose into the demo JSON shape would require the later structured-output work. Confirm the stdout change before implementation. On failure, report the operation and safe status or input name on stderr and exit nonzero. Never echo headers, raw error bodies or credentials. Keep warnings separate from stdout.

## Risks / Trade-offs

- **Disclosure and cost** → Run live checks only on approved synthetic changes. Document that patches leave the machine and calls may be billed. Keep secrets out of fixture notes, logs and tests.
- **False confidence from demo data or mocks** → Use a distinctive non-demo patch in offline tests. Separately require the actual model to identify the fake secret by file. Change only the model key for the failure run so the request reaches model authentication.
- **Incomplete or unreliable reviews** → Record missing patch warnings, API and prompt size limits, absent caller context, model variability, lack of retries, and lack of automatic run history. A rejected request must remain a visible failure.

## Migration Plan

Document how to export the existing environment variables in the invoking shell. Update the README example and warn consumers relying on `NOT_IMPLEMENTED` JSON before switching stdout. No stored data or workflow migration is required. If the live path fails validation, withhold rollout and record the blocker; never silently fall back to a demo result.
