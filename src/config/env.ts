import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8000),
  APP_URL: z.string().url(),
  API_BASE_URL: z.string().url(),
});

export type AppEnv = z.infer<typeof envSchema>;

function loadValidatedEnv(): AppEnv {
  const parsed = envSchema.safeParse({
    PORT: import.meta.env.PORT,
    APP_URL: import.meta.env.APP_URL,
    API_BASE_URL: import.meta.env.API_BASE_URL,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid application environment configuration: ${details}`);
  }

  return parsed.data;
}

export const env: AppEnv = loadValidatedEnv();
