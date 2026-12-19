import { describe, expect, it } from 'vitest';

import { defaultGuidelines } from '../prompts/default-guidelines.js';
import { prepareReview } from './review-pr.js';
import type { ReviewRequest } from '../types.js';

const request: ReviewRequest = {
  files: [],
  guidelines: defaultGuidelines,
  pullRequest: { number: 7, repository: 'octo/sandbox' },
};

describe('prepareReview', () => {
  it('uses available patches, including lockfiles, and names omissions', () => {
    const result = prepareReview({
      ...request,
      files: [
        {
          filename: 'app/settings.ts',
          patch: '+const customSetting = true;',
          status: 'added',
        },
        { filename: 'uv.lock', patch: '+version = 2', status: 'modified' },
        { filename: 'logo.png', status: 'modified' },
        { filename: 'blank.ts', patch: ' \n ', status: 'modified' },
      ],
    });

    expect(result.prompt?.input).toContain('Pull Request #7');
    expect(result.prompt?.input).toContain('+const customSetting = true;');
    expect(result.prompt?.input).toContain('+version = 2');
    expect(result.prompt?.instructions).toContain('security-secrets');
    expect(result.prompt?.input).not.toContain('logo.png');
    expect(result.prompt?.input).not.toContain('blank.ts');
    expect(result.prompt?.input).not.toContain('Description:');
    expect(result.skippedFiles).toEqual(['logo.png', 'blank.ts']);
  });

  it('names omitted files without building a prompt when no patch is usable', () => {
    const result = prepareReview({
      ...request,
      files: [{ filename: 'blank.ts', patch: ' \n ', status: 'modified' }],
    });
    expect(result.skippedFiles).toEqual(['blank.ts']);
    expect(result.prompt).toBeUndefined();
  });
});
