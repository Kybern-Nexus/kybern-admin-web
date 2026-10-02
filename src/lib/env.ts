import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_APP_ENV: z
    .enum(["development", "staging", "production", "test"])
    .default("development"),
  NEXT_PUBLIC_API_ORIGIN: z.string().min(1).default("http://localhost:8080"),
  NEXT_PUBLIC_SITE_ORIGIN: z.string().min(1).default("http://localhost:3001"),
  NEXT_PUBLIC_SENTRY_DSN: z.string().optional().default(""),
});

const parseEnv = () => {
  const result = envSchema.safeParse({
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
    NEXT_PUBLIC_API_ORIGIN: process.env.NEXT_PUBLIC_API_ORIGIN,
    NEXT_PUBLIC_SITE_ORIGIN: process.env.NEXT_PUBLIC_SITE_ORIGIN,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
  });

  if (!result.success) {
    console.error("❌ Invalid environment variables:", result.error.format());
    throw new Error("Invalid frontend environment configuration.");
  }

  return result.data;
};

export const env = parseEnv();
