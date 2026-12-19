import { redactCredentials } from '../config.js';
import type { AppEnvironment } from '../config.js';
import { fetchPullRequestFiles } from '../github/pull-request-files.js';
import { generateOpenAiReview } from '../llm/openai-review.js';
import { defaultGuidelines } from '../prompts/default-guidelines.js';
import { buildReviewPrompt } from './build-review-prompt.js';
import type { PullRequestFile, ReviewRequest } from '../types.js';

type PullRequestTarget = {
  owner: string;
  repo: string;
  number: number;
};

export function prepareReview(request: ReviewRequest): {
  prompt: string;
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

  if (files.length === 0) {
    throw new Error('GitHub returned no usable patches for this pull request');
  }

  return { prompt: buildReviewPrompt({ ...request, files }), skippedFiles };
}

export async function reviewPullRequest(
  { owner, repo, number }: PullRequestTarget,
  environment: AppEnvironment,
  warn: (message: string) => void
): Promise<string> {
  if (environment.MODEL_PROVIDER !== 'openai') {
    throw new Error(
      'Unsupported MODEL_PROVIDER; the local baseline supports openai only'
    );
  }

  const model = environment.MODEL_NAME;
  if (redactCredentials(model, environment) !== model) {
    throw new Error('Invalid MODEL_NAME: contains a configured credential');
  }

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

  const review = await generateOpenAiReview(
    redactCredentials(prompt, environment),
    model,
    environment.MODEL_API_KEY
  );
  return redactCredentials(review, environment);
}
