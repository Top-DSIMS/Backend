import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema',
  migrations: {
    path: 'prisma/schema/migrations',
    seed: 'node dist/prisma/seed/main.js',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? 'postgresql://localhost:5432/prisma',
  },
});
