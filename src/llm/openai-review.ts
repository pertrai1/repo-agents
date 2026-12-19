import { z } from 'zod';

import type { ReviewPrompt } from '../types.js';

const responseSchema = z.object({
  status: z.string(),
  output: z.array(z.looseObject({ type: z.string() })),
});
const messagesSchema = z.array(
  z.object({
    role: z.literal('assistant'),
    status: z.literal('completed'),
    content: z.array(
      z.discriminatedUnion('type', [
        z.object({ type: z.literal('output_text'), text: z.string() }),
        z.object({ type: z.literal('refusal') }),
      ])
    ),
  })
);

function readCompletedOutput(body: unknown) {
  const result = responseSchema.safeParse(body);
  if (!result.success) {
    throw new Error('OpenAI returned an invalid review response');
  }
  if (result.data.status !== 'completed') {
    throw new Error('OpenAI review did not complete');
  }
  return result.data.output;
}

function readReviewText(body: unknown): string {
  const output = readCompletedOutput(body);
  const messages = messagesSchema.safeParse(
    output.filter((item) => item.type === 'message')
  );
  if (!messages.success) {
    throw new Error('OpenAI returned an invalid review response');
  }

  const parts = messages.data.flatMap(({ content }) => content);
  if (parts.some((part) => part.type === 'refusal')) {
    throw new Error('OpenAI refused to generate a review');
  }

  const review = parts
    .filter((part) => part.type === 'output_text')
    .map((part) => part.text)
    .join('\n')
    .trim();
  if (review.length === 0) {
    throw new Error('OpenAI returned no review text');
  }
  return review;
}

export async function generateOpenAiReview(
  { instructions, input }: ReviewPrompt,
  model: string,
  apiKey: string
): Promise<string> {
  let response: Response;
  try {
    response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ model, instructions, input, store: false }),
      redirect: 'error',
    });
  } catch {
    throw new Error('Could not reach OpenAI to generate a review');
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error(
      `OpenAI authentication failed (HTTP ${String(response.status)})`
    );
  }
  if (!response.ok) {
    throw new Error(
      `OpenAI review request failed (HTTP ${String(response.status)})`
    );
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error('OpenAI returned invalid JSON for the review');
  }
  return readReviewText(body);
}
