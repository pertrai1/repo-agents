import { pathToFileURL } from 'node:url';
import { parseArgs, stripVTControlCharacters } from 'node:util';

import { ZodError } from 'zod';

import { loadEnvironment, redactCredentials } from './config.js';
import { reviewPullRequest } from './review/review-pr.js';

const REVIEW_USAGE =
  'Usage: npm run dev -- review-pr --owner <owner> --repo <repo> --pr <number>';

function parseCommandArgs(args: string[]) {
  try {
    return parseArgs({
      args,
      allowPositionals: true,
      options: {
        owner: { type: 'string' },
        pr: { type: 'string' },
        repo: { type: 'string' },
      },
    });
  } catch {
    throw new Error(`Invalid command arguments. ${REVIEW_USAGE}`);
  }
}

function requireReviewOption(value: string | undefined): string {
  if (!value) {
    throw new Error(REVIEW_USAGE);
  }
  return value;
}

function parsePullRequestNumber(value: string): number {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number <= 0) {
    throw new Error('Invalid pull request number');
  }
  return number;
}

function stripTerminalControls(text: string): string {
  return stripVTControlCharacters(text).replace(/\p{Cc}/gu, (character) =>
    character === '\n' || character === '\t' ? character : ''
  );
}

async function runCommand(args: string[]): Promise<void> {
  const { positionals, values } = parseCommandArgs(args);
  const command = positionals[0] ?? 'doctor';

  if (command === 'doctor') {
    const environment = loadEnvironment();

    console.log(
      JSON.stringify(
        {
          modelName: redactCredentials(environment.MODEL_NAME, environment),
          modelProvider: redactCredentials(
            environment.MODEL_PROVIDER,
            environment
          ),
          status: 'ok',
        },
        null,
        2
      )
    );

    return;
  }

  if (command !== 'review-pr') {
    throw new Error('Unknown command; expected doctor or review-pr');
  }

  const target = {
    owner: requireReviewOption(values.owner),
    repo: requireReviewOption(values.repo),
    number: parsePullRequestNumber(requireReviewOption(values.pr)),
  };
  const review = await reviewPullRequest(
    target,
    loadEnvironment(),
    console.error
  );
  console.log(process.stdout.isTTY ? stripTerminalControls(review) : review);
}

export async function main(args = process.argv.slice(2)): Promise<number> {
  try {
    await runCommand(args);
    return 0;
  } catch (error) {
    if (error instanceof ZodError) {
      const fields = error.issues
        .map((issue) => issue.path.join('.'))
        .join(', ');
      console.error(`Invalid environment configuration: ${fields}`);
    } else {
      console.error(error instanceof Error ? error.message : 'Command failed');
    }
    return 1;
  }
}

const entrypoint = process.argv[1];
if (entrypoint && pathToFileURL(entrypoint).href === import.meta.url) {
  process.exitCode = await main();
}
