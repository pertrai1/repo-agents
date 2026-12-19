import { z } from 'zod';

const environmentSchema = z.object({
  GITHUB_TOKEN: z.string().min(1, 'GITHUB_TOKEN is required'),
  MODEL_API_KEY: z.string().min(1, 'MODEL_API_KEY is required'),
  MODEL_NAME: z.string().min(1).default('gpt-4.1-mini'),
  MODEL_PROVIDER: z.string().min(1).default('openai'),
});

export type AppEnvironment = z.infer<typeof environmentSchema>;

export function redactCredentials(
  text: string,
  environment: AppEnvironment
): string {
  const credentials = [
    environment.GITHUB_TOKEN,
    environment.MODEL_API_KEY,
  ].sort((first, second) => second.length - first.length);
  return credentials.reduce(
    (result, credential) => result.replaceAll(credential, '[REDACTED]'),
    text
  );
}

export function loadEnvironment(
  source: NodeJS.ProcessEnv = process.env
): AppEnvironment {
  return environmentSchema.parse({
    ...source,
    GITHUB_TOKEN: source.GITHUB_TOKEN?.trim(),
    MODEL_API_KEY: source.MODEL_API_KEY?.trim(),
  });
}
