import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { main } from './cli.js';

const TARGET = [
  'review-pr',
  '--owner',
  'octo',
  '--repo',
  'sandbox',
  '--pr',
  '17',
];
const FILES_URL =
  'https://api.github.com/repos/octo/sandbox/pulls/17/files?per_page=100&page=1';
const MODEL_URL = 'https://api.openai.com/v1/responses';
const GITHUB_CREDENTIAL = 'dummy-github-credential';
const MODEL_CREDENTIAL = 'dummy-model-credential';
const REVIEW = 'Summary\nA distinctive review from the provider.';

function filesResponse() {
  return Response.json([
    {
      filename: 'custom.ts',
      status: 'added',
      patch: `+const customSetting = '${GITHUB_CREDENTIAL}';`,
    },
    { filename: 'logo.png', status: 'modified' },
  ]);
}

function reviewResponse(text: string) {
  return Response.json({
    status: 'completed',
    output: [
      {
        type: 'message',
        role: 'assistant',
        status: 'completed',
        content: [{ type: 'output_text', text }],
      },
    ],
  });
}

const fetch = vi.fn<typeof globalThis.fetch>();

beforeEach(() => {
  fetch.mockReset();
  vi.stubGlobal('fetch', fetch);
  vi.stubEnv('GITHUB_TOKEN', GITHUB_CREDENTIAL);
  vi.stubEnv('MODEL_API_KEY', MODEL_CREDENTIAL);
  vi.stubEnv('MODEL_PROVIDER', 'openai');
  vi.stubEnv('MODEL_NAME', 'test-model');
  vi.spyOn(console, 'log').mockReturnValue(undefined);
  vi.spyOn(console, 'error').mockReturnValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('review-pr command', () => {
  it('prints actual model output and reports unavailable files on stderr', async () => {
    fetch
      .mockResolvedValueOnce(filesResponse())
      .mockResolvedValueOnce(reviewResponse(`${REVIEW}\n${MODEL_CREDENTIAL}`));

    const exitCode = await main(TARGET);
    expect(console.log).toHaveBeenCalledExactlyOnceWith(
      `${REVIEW}\n[REDACTED]`
    );
    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      'Skipped "logo.png": GitHub did not provide a usable patch'
    );
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      FILES_URL,
      expect.objectContaining({
        method: 'GET',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${GITHUB_CREDENTIAL}`,
        },
      })
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      MODEL_URL,
      expect.objectContaining({
        method: 'POST',
        headers: {
          Authorization: `Bearer ${MODEL_CREDENTIAL}`,
          'Content-Type': 'application/json',
        },
      })
    );

    const body = fetch.mock.calls[1]?.[1]?.body;
    expect(body).toContain('+const customSetting');
    expect(body).toContain('test-model');
    expect(body).toContain('security-secrets');
    expect(body).not.toContain('sk_live_example');
    expect(body).not.toContain(GITHUB_CREDENTIAL);
    expect(body).not.toContain(MODEL_CREDENTIAL);
    expect(exitCode).toBe(0);
  });

  it('reports a rejected key and never prints a successful review', async () => {
    fetch
      .mockResolvedValueOnce(filesResponse())
      .mockResolvedValueOnce(
        Response.json({ error: MODEL_CREDENTIAL }, { status: 401 })
      );

    const exitCode = await main(TARGET);
    expect(console.log).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenLastCalledWith(
      'OpenAI authentication failed (HTTP 401)'
    );
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(exitCode).toBe(1);
  });

  it.each([
    [404, 'GitHub pull request files request failed (HTTP 404)'],
    [200, 'GitHub returned no usable patches for this pull request'],
  ])(
    'never sends a model request when files are unusable (%s)',
    async (status, error) => {
      fetch.mockResolvedValueOnce(Response.json([], { status }));

      expect(await main(TARGET)).toBe(1);
      expect(console.log).not.toHaveBeenCalled();
      expect(console.error).toHaveBeenCalledExactlyOnceWith(error);
      expect(fetch).toHaveBeenCalledTimes(1);
    }
  );

  it('names omitted files even when none of their patches are usable', async () => {
    fetch.mockResolvedValueOnce(
      Response.json([
        { filename: 'logo.png', status: 'modified' },
        {
          filename: `${GITHUB_CREDENTIAL}.png`,
          status: 'modified',
          patch: ' ',
        },
      ])
    );

    expect(await main(TARGET)).toBe(1);
    expect(console.error).toHaveBeenNthCalledWith(
      1,
      'Skipped "logo.png": GitHub did not provide a usable patch'
    );
    expect(console.error).toHaveBeenNthCalledWith(
      2,
      'Skipped "[REDACTED].png": GitHub did not provide a usable patch'
    );
    expect(console.error).toHaveBeenLastCalledWith(
      'GitHub returned no usable patches for this pull request'
    );
    expect(console.log).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['owner', 'GitHub owner', GITHUB_CREDENTIAL],
    ['repo', 'GitHub repository name', MODEL_CREDENTIAL],
  ])(
    'rejects a credential-bearing --%s before fetching',
    async (flag, name, credential) => {
      const args = [...TARGET];
      args[args.indexOf(`--${flag}`) + 1] = `prefix-${credential}`;

      expect(await main(args)).toBe(1);
      expect(fetch).not.toHaveBeenCalled();
      expect(console.error).toHaveBeenCalledExactlyOnceWith(
        `Invalid ${name}: contains a configured credential`
      );
      expect(console.log).not.toHaveBeenCalled();
    }
  );

  it('fails before any request when a required flag is missing', async () => {
    expect(await main(TARGET.slice(0, 5))).toBe(1);
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('Usage:')
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('fails before any request when the PR number is invalid', async () => {
    expect(await main([...TARGET.slice(0, -1), '1.5'])).toBe(1);
    expect(console.error).toHaveBeenCalledWith('Invalid pull request number');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('names the missing credential without making a request', async () => {
    vi.stubEnv('MODEL_API_KEY', '');

    expect(await main(TARGET)).toBe(1);
    expect(console.error).toHaveBeenCalledWith(
      'Invalid environment configuration: MODEL_API_KEY'
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('fails before any request when the configured provider is unsupported', async () => {
    vi.stubEnv('MODEL_PROVIDER', 'other-provider');

    expect(await main(TARGET)).toBe(1);
    expect(console.error).toHaveBeenCalledWith(
      'Unsupported MODEL_PROVIDER; the local baseline supports openai only'
    );
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('doctor command', () => {
  it('reports provider and model without checking remote credentials', async () => {
    expect(await main(['doctor'])).toBe(0);
    expect(console.log).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify(
        { modelName: 'test-model', modelProvider: 'openai', status: 'ok' },
        null,
        2
      )
    );
    expect(console.error).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
});
