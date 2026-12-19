import { describe, expect, it } from 'vitest';

import { defaultGuidelines } from '../prompts/default-guidelines.js';
import { buildReviewPrompt } from './build-review-prompt.js';

describe('buildReviewPrompt', () => {
  it('includes structured instructions, guidelines, and changed files', () => {
    const { instructions, input } = buildReviewPrompt({
      files: [
        {
          filename: 'app/config.py',
          patch: '+STRIPE_SECRET_KEY = "sk_live_example"',
          status: 'added',
        },
      ],
      guidelines: defaultGuidelines,
      pullRequest: {
        body: 'Adds a sensitive configuration change.',
        number: 42,
        repository: 'octo/reviewme',
        title: 'Add refund ratios',
      },
    });

    expect(instructions).toContain('Summary');
    expect(instructions).toContain('Issues Found');
    expect(instructions).toContain('security-secrets');
    expect(input).toContain('app/config.py');
    expect(input).toContain('octo/reviewme');
    expect(input).toContain('Pull Request #42: Add refund ratios');
    expect(input).toContain('Adds a sensitive configuration change.');
  });
});
