import { redactCredentials } from '../config.js';
import type { AppEnvironment } from '../config.js';
import { fetchPullRequestFiles } from '../github/pull-request-files.js';
import { generateOpenAiReview } from '../llm/openai-review.js';
import { defaultGuidelines } from '../prompts/default-guidelines.js';
import { buildReviewPrompt } from './build-review-prompt.js';
import type { PullRequestFile, ReviewPrompt, ReviewRequest } from '../types.js';

const STRIPE_CREDENTIAL = /\b(?:sk|rk)_(?:live|test)_[\w-]+\b/g;

type PullRequestTarget = {
  owner: string;
  repo: string;
  number: number;
};

export function prepareReview(request: ReviewRequest): {
  prompt: ReviewPrompt | undefined;
  skippedFiles: string[];
} {
  const files: PullRequestFile[] = [];
  const skippedFiles: string[] = [];
  for (const file of request.files) {
    if (file.patch?.trim()) {
      files.push(file);
    } else {
      skippedFiles.push(file.filename);
    }
  }

  const prompt =
    files.length === 0 ? undefined : buildReviewPrompt({ ...request, files });
  return { prompt, skippedFiles };
}

function validateReviewInputs(
  { owner, repo }: PullRequestTarget,
  environment: AppEnvironment
): void {
  if (environment.MODEL_PROVIDER !== 'openai') {
    throw new Error(
      'Unsupported MODEL_PROVIDER; the local baseline supports openai only'
    );
  }

  const outboundFields = {
    'GitHub owner': owner,
    'GitHub repository name': repo,
    MODEL_NAME: environment.MODEL_NAME,
  };
  for (const [field, value] of Object.entries(outboundFields)) {
    if (redactCredentials(value, environment) !== value) {
      throw new Error(`Invalid ${field}: contains a configured credential`);
    }
  }
}

export async function reviewPullRequest(
  target: PullRequestTarget,
  environment: AppEnvironment,
  warn: (message: string) => void
): Promise<string> {
  validateReviewInputs(target, environment);
  const { owner, repo, number } = target;

  const files = await fetchPullRequestFiles(
    owner,
    repo,
    number,
    environment.GITHUB_TOKEN
  );
  const { prompt, skippedFiles } = prepareReview({
    files,
    guidelines: defaultGuidelines,
    pullRequest: { number, repository: `${owner}/${repo}` },
  });

  for (const filename of skippedFiles) {
    const safeFilename = JSON.stringify(
      redactCredentials(filename, environment)
    );
    warn(`Skipped ${safeFilename}: GitHub did not provide a usable patch`);
  }
  if (prompt === undefined) {
    throw new Error('GitHub returned no usable patches for this pull request');
  }

  const review = await generateOpenAiReview(
    {
      instructions: redactCredentials(prompt.instructions, environment),
      input: redactCredentials(prompt.input, environment),
    },
    environment.MODEL_NAME,
    environment.MODEL_API_KEY
  );
  return redactCredentials(review, environment).replace(
    STRIPE_CREDENTIAL,
    '[REDACTED]'
  );
}
