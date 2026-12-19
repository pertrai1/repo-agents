# Repo Agents

The first agent in this repository is an automated pull request reviewer built with strict TypeScript, Node.js 20+, and GitHub Actions.

## Stack

- TypeScript in strict mode with ESM output
- Node.js 20+
- `tsc` for production builds
- `tsx` for local development
- Vitest with V8 coverage
- ESLint with `eslint-plugin-llm-core`
- Prettier
- GitHub Actions CI
- Zod for environment validation

## Scripts

- `npm run dev -- doctor` - Validate required environment configuration.
- `npm run dev -- review-pr --owner <owner> --repo <repo> --pr <number>` - Review a pull request locally without posting to GitHub.
- `npm run build` - Compile production output to `dist/`.
- `npm run typecheck` - Run TypeScript without emitting files.
- `npm run test` - Run Vitest with coverage.
- `npm run lint` - Run ESLint.
- `npm run format` - Check formatting with Prettier.
- `npm run verify` - Run format, lint, typecheck, tests, and build.

## Getting Started

1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Export the variables listed in `.env.example` in the shell that runs the reviewer. Use your secret manager or a private environment file to set `GITHUB_TOKEN` (pull request read access on the target) and `MODEL_API_KEY` (access to the selected model). The CLI does not load `.env` automatically. Leave `MODEL_PROVIDER` and `MODEL_NAME` unset to use `openai` and `gpt-4.1-mini`.
4. Run `npm run --silent dev -- doctor` to check the local configuration. It reports the provider and model without making network requests or printing either credential.
5. Run `npm run verify`.

## Local pull request review

```bash
npm run --silent dev -- review-pr --owner "$FIXTURE_OWNER" --repo "$FIXTURE_REPO" --pr "$MAIN_PR"
```

The command sends available patches to OpenAI, which may bill the request. Use it only on pull requests whose contents you can share with the provider. `--silent` suppresses npm's script banner so stdout contains just the review. The review is text, for example:

```text
Summary
The pull request adds a reporting feature.

Issues Found
CRITICAL: app/config.py embeds a credential in source code.
```

The command reports omitted patches and errors on stderr. A failed run returns a nonzero exit code without printing a review. See the [local baseline record](docs/reviewer/baseline.md) for fixture and validation status.

## Project Structure

- `src/cli.ts` - Local configuration check and pull request review entrypoint.
- `src/config.ts` - Environment parsing and validation.
- `src/github/` - Read-only pull request file retrieval.
- `src/llm/` - Model response handling.
- `src/prompts/` - Prompt and guideline defaults.
- `src/review/` - Review prompt construction and baseline review behavior.
- `.github/workflows/ci.yml` - CI workflow for format, lint, test, and build checks.
