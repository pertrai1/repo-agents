import { z } from 'zod';

import type { PullRequestFile } from '../types.js';

const PAGE_SIZE = 100;
const MAX_PAGES = 30;
const FILE_LIMIT = PAGE_SIZE * MAX_PAGES;
const filesSchema = z.array(
  z.object({
    filename: z.string().min(1),
    status: z.enum([
      'added',
      'changed',
      'copied',
      'modified',
      'removed',
      'renamed',
      'unchanged',
    ]),
    patch: z.string().optional(),
  })
);

function pullRequestFilesEndpoint(
  owner: string,
  repo: string,
  number: number
): string {
  if (!/^[a-z\d-]+$/i.test(owner)) {
    throw new Error('Invalid GitHub owner');
  }
  if (!/^[a-z\d._-]+$/i.test(repo) || ['.', '..'].includes(repo)) {
    throw new Error('Invalid GitHub repository name');
  }
  return `https://api.github.com/repos/${owner}/${repo}/pulls/${String(number)}/files`;
}

async function requestFilePage(url: string, token: string): Promise<Response> {
  try {
    return await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
      },
      redirect: 'manual',
    });
  } catch {
    throw new Error('Could not reach GitHub to fetch pull request files');
  }
}

async function readFilePage(response: Response): Promise<PullRequestFile[]> {
  if (!response.ok) {
    throw new Error(
      `GitHub pull request files request failed (HTTP ${String(response.status)})`
    );
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error('GitHub returned invalid JSON for pull request files');
  }

  const result = filesSchema.safeParse(body);
  if (!result.success) {
    throw new Error('GitHub returned an invalid pull request file list');
  }

  return result.data.map(({ filename, status, patch }) =>
    patch === undefined ? { filename, status } : { filename, status, patch }
  );
}

export async function fetchPullRequestFiles(
  owner: string,
  repo: string,
  number: number,
  token: string
): Promise<PullRequestFile[]> {
  const endpoint = pullRequestFilesEndpoint(owner, repo, number);
  const files: PullRequestFile[] = [];

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const url = `${endpoint}?per_page=${String(PAGE_SIZE)}&page=${String(page)}`;
    const response = await requestFilePage(url, token);
    files.push(...(await readFilePage(response)));
    if (files.length >= FILE_LIMIT) {
      throw new Error(
        `GitHub pull request files may be incomplete at the ${String(FILE_LIMIT)}-file limit`
      );
    }

    // Only use the link to detect another page; keep the request on the original endpoint.
    if (!/;\s*rel="next"/.test(response.headers.get('link') ?? '')) {
      return files;
    }
  }

  throw new Error('GitHub pull request files exceeded the pagination limit');
}
