import 'dotenv/config'
import { execSync } from 'node:child_process'

/**
 * Prepares the test database once per run: applies migrations, then wipes and
 * reseeds LoanFlow data. Skipped when TEST_DATABASE_URL is not set.
 */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL
  if (!url) {
    console.warn('TEST_DATABASE_URL not set: API tests are skipped, unit tests still run.')
    return
  }
  // The seed's --reset truncates every LoanFlow table: only ever do that to a test database
  const dbName = new URL(url).pathname.slice(1)
  if (!/test/i.test(dbName)) throw new Error(`Refusing to reset "${dbName}": TEST_DATABASE_URL must point to a database with "test" in its name`)

  const env = { ...process.env, DATABASE_URL: url, DIRECT_URL: '' }
  execSync('npx prisma migrate deploy', { env, stdio: 'pipe' })
  execSync('npx tsx prisma/seed.ts --reset', { env, stdio: 'pipe' })
}
