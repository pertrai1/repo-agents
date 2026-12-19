# Tasks

## 1. Step 0: Verify the fixture and environment (tracker 1.0)

- [x] 1.1 Identify an approved fixture repository with Actions enabled. Record the owner, repo, both PR numbers and expected outcomes in `docs/reviewer/baseline.md`. Check the fake secret, nested conditionals, guarded division and its caller, lockfile, large source change, tests, and spelling-only comparison against the actual revisions.
- [ ] 1.2 Document how to supply `GITHUB_TOKEN`, `MODEL_API_KEY`, `MODEL_PROVIDER` and `MODEL_NAME` through the shell in `README.md`. Run `npm run dev -- doctor` and check that it reports the intended provider and model without credentials. Verify tracker 1.2's later comment permission separately without writing to GitHub.
- [x] 1.3 Directly fetch `GET /repos/{owner}/{repo}/pulls/{number}/files` with authentication. Record the status, file paths and patch availability, including the fake secret's file. Treat failed access, an empty list or a missing secret patch as blockers for fixture acceptance.
- [ ] 1.4 Update `tasks/tasks-code-review-agent.md` as each subtask is verified. Check 1.0 only after 1.1–1.6 in that tracker have evidence and `npm run verify` passes. Append its token usage summary or the applicable unavailable/no-usage note.

## 2. Step 1: Retrieve and prepare the requested diff

- [x] 2.1 Add failing tests for authenticated GitHub reads, a second page, optional patches, malformed data and access failure. Implement the validated files client in `src/github/` and align `src/types.ts` with valid statuses. Run `npx vitest run src/github` and check the requested coordinates and normalized files.
- [x] 2.2 Extend `src/review/` tests first, then adapt patch selection and prompt construction. Run `npx vitest run src/review` to verify a distinctive non-demo patch, default guidelines, absent and present metadata, usable lockfile patches, explicit omissions and rejection of an entirely unusable diff. Update tracker 2.4 on verification.

## 3. Step 1: Generate and print a local review

- [x] 3.1 Test the OpenAI client with simulated completed, refused, incomplete, blank, malformed and authentication-error responses before implementing it in `src/llm/`. Run `npx vitest run src/llm` to check model selection, extracted text and safe errors, including a response that echoes a dummy key.
- [x] 3.2 Confirm approval for replacing demo JSON with review text. Add failing CLI and orchestration tests using fake HTTP responses. Verify the demo fails to pass through a unique returned review and cannot satisfy the invalid-key case.
- [x] 3.3 Replace the demo request and placeholder with the real review path. Run `npx vitest run src/cli.test.ts src/review src/config.test.ts` to verify stdout, stderr, exit status, missing input, unsupported provider, no model call on retrieval failure, and unchanged `doctor` behavior. Assert GitHub receives only reads, each service sees only its own credential, and the prompt contains the requested patch without demo data.
- [x] 3.4 Update the README command and output examples, disclosure of patch transmission and cost, and link to the baseline record. Check the documented flags against the CLI tests and mark tracker 2.2 and 2.6 only after their checks pass.

## 4. Step 1: Validate the live baseline and record limitations

- [ ] 4.1 Run `npm run dev -- review-pr --owner <owner> --repo <repo> --pr <number>` against the main fixture. Verify exit zero and a printed finding identifying the fake Stripe key by file. If missed, refine the general prompt and repeat the tests and live run. Record the revision, model, outcome and available usage without key values.
- [ ] 4.2 Repeat on the same revision with a nonempty invalid `MODEL_API_KEY` scoped to that invocation. Verify model authentication fails visibly with nonzero exit, no successful review and no key disclosure. Check the PR for absence of new reviewer comments across both runs and record sanitized observations.
- [ ] 4.3 Document manual triggering, lack of run history and retries, rate limits, patch and context limits, and model variability in `docs/reviewer/baseline.md`. Check the record against both runs and update tracker 2.7–2.9 only with evidence. Leave live tasks open if access is blocked.
- [ ] 4.4 Run `npm run verify` and review the diff for leaked credentials or unintended workflow changes. Check tracker 2.0 only when all subtasks have passed, append the token usage summary or unavailable note, and rerun verification after tracking edits.
