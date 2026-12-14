import 'dotenv/config'

// API tests run against TEST_DATABASE_URL, never the development or production database
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL
process.env.NODE_ENV = 'test'
process.env.JWT_SECRET ??= 'test-secret-test-secret-test-secret-123'
process.env.LOGIN_RATE_LIMIT = '1000'
