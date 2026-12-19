import { afterEach, describe, expect, it, vi } from 'vitest';

import { generateOpenAiReview } from './openai-review.js';

const API_KEY = 'dummy-model-key';
const MODEL = 'review-test-model';
const PROMPT = {
  instructions: 'Review the changes against the guidelines.',
  input: 'Changed files:\n+test patch',
};

function message(...content: unknown[]) {
  return { type: 'message', role: 'assistant', status: 'completed', content };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('generateOpenAiReview', () => {
  it('requests the configured model and returns completed assistant text', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
      Response.json({
        status: 'completed',
        output: [
          { type: 'reasoning' },
          message(
            { type: 'output_text', text: 'Summary' },
            { type: 'output_text', text: 'A distinctive model finding.' }
          ),
        ],
      })
    );
    vi.stubGlobal('fetch', fetch);

    await expect(generateOpenAiReview(PROMPT, MODEL, API_KEY)).resolves.toBe(
      'Summary\nA distinctive model finding.'
    );
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      'https://api.openai.com/v1/responses',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ model: MODEL, ...PROMPT, store: false }),
        redirect: 'error',
      })
    );
  });

  it.each([
    [
      'incomplete',
      {
        status: 'incomplete',
        output: [message({ type: 'output_text', text: 'Partial text' })],
      },
      'OpenAI review did not complete',
    ],
    [
      'refused',
      {
        status: 'completed',
        output: [message({ type: 'refusal', refusal: 'Cannot review' })],
      },
      'OpenAI refused to generate a review',
    ],
    [
      'blank',
      {
        status: 'completed',
        output: [message({ type: 'output_text', text: ' \n' })],
      },
      'OpenAI returned no review text',
    ],
    [
      'malformed',
      {
        status: 'completed',
        output: [message({ type: 'output_text', text: 42 })],
      },
      'OpenAI returned an invalid review response',
    ],
  ])('rejects %s responses', async (_case, body, error) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body)));

    await expect(generateOpenAiReview(PROMPT, MODEL, API_KEY)).rejects.toThrow(
      error
    );
  });

  it('reports an authentication error without echoing the response body', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ error: { message: API_KEY } }, { status: 401 })
        )
    );

    await expect(generateOpenAiReview(PROMPT, MODEL, API_KEY)).rejects.toThrow(
      /^OpenAI authentication failed \(HTTP 401\)$/
    );
  });
});
