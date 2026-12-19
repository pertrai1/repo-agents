import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchPullRequestFiles } from './pull-request-files.js';

const FILES_URL = 'https://api.github.com/repos/octo/sandbox/pulls/17/files';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchPullRequestFiles', () => {
  it('reads every page of the requested PR and normalizes optional patches', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(
        Response.json(
          [{ filename: 'app.ts', status: 'copied', patch: '+const name = 1;' }],
          {
            headers: {
              link: `<${FILES_URL}?per_page=100&page=2>; rel="next"`,
            },
          }
        )
      )
      .mockResolvedValueOnce(
        Response.json([{ filename: 'logo.png', status: 'added' }])
      );
    vi.stubGlobal('fetch', fetch);

    await expect(
      fetchPullRequestFiles('octo', 'sandbox', 17, 'dummy-github-token')
    ).resolves.toEqual([
      { filename: 'app.ts', status: 'copied', patch: '+const name = 1;' },
      { filename: 'logo.png', status: 'added' },
    ]);
    const read = {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: 'Bearer dummy-github-token',
      },
      redirect: 'manual',
    };
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      `${FILES_URL}?per_page=100&page=1`,
      read
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      `${FILES_URL}?per_page=100&page=2`,
      read
    );
  });

  it('rejects a malformed file list', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json([{ filename: 'app.ts', status: 'added', patch: 42 }])
        )
    );

    await expect(
      fetchPullRequestFiles('octo', 'sandbox', 17, 'dummy-github-token')
    ).rejects.toThrow('GitHub returned an invalid pull request file list');
  });

  it('reports a redirect without following its location', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementation((_url, options) => {
        if (options?.redirect !== 'manual') {
          return Promise.reject(
            new Error('Redirect response was not returned')
          );
        }
        return Promise.resolve(
          Response.redirect('https://api.github.com/repos/octo/renamed', 301)
        );
      });
    vi.stubGlobal('fetch', fetch);

    await expect(
      fetchPullRequestFiles('octo', 'sandbox', 17, 'dummy-github-token')
    ).rejects.toThrow('GitHub pull request files request failed (HTTP 301)');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('rejects a final page at the file cap even without a next link', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    for (let page = 1; page <= 30; page += 1) {
      const files = Array.from({ length: 100 }, (_, index) => ({
        filename: `file-${String(page)}-${String(index)}.txt`,
        status: 'added',
        patch: '+content',
      }));
      fetch.mockResolvedValueOnce(
        Response.json(
          files,
          page < 30
            ? {
                headers: {
                  link: `<${FILES_URL}?page=${String(page + 1)}>; rel="next"`,
                },
              }
            : undefined
        )
      );
    }
    vi.stubGlobal('fetch', fetch);

    await expect(
      fetchPullRequestFiles('octo', 'sandbox', 17, 'dummy-github-token')
    ).rejects.toThrow('may be incomplete at the 3000-file limit');
    expect(fetch).toHaveBeenCalledTimes(30);
  });

  it('does not return a partial file list when a later page fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json(
            [{ filename: 'app.ts', status: 'added', patch: '+hi' }],
            {
              headers: {
                link: `<${FILES_URL}?per_page=100&page=2>; rel="next"`,
              },
            }
          )
        )
        .mockResolvedValueOnce(
          Response.json(
            { message: 'Bearer dummy-github-token' },
            { status: 403 }
          )
        )
    );

    await expect(
      fetchPullRequestFiles('octo', 'sandbox', 17, 'dummy-github-token')
    ).rejects.toThrow(
      /^GitHub pull request files request failed \(HTTP 403\)$/
    );
  });
});
