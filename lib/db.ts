import postgres from 'postgres'

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error(
    'Missing required environment variable: DATABASE_URL. ' +
    'Please set DATABASE_URL to your PostgreSQL connection string.'
  )
}

const sql = postgres(databaseUrl, {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
})

function shutdown() {
  sql.end({ timeout: 5 }).finally(() => process.exit(0))
}

process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)

export default sql
