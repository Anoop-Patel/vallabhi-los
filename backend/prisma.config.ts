import 'dotenv/config'
import { defineConfig } from 'prisma/config'

/**
 * Prisma CLI config. Migrations use DIRECT_URL when set (Neon: the non-pooled
 * connection), otherwise DATABASE_URL. The app itself always uses DATABASE_URL.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || '',
  },
})
