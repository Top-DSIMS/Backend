import 'dotenv/config';

/**
 * Better Auth config entrypoint for @better-auth/cli (migrate, etc.).
 * CLI looks for auth.ts at project root; actual config lives in src/auth/auth.config.ts
 */
export { auth } from './src/auth/auth.config';
