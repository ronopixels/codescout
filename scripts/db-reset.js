#!/usr/bin/env node

const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const readline = require('readline')

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
})

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
}

function log(message, color = '') {
  console.log(`${color}${message}${colors.reset}`)
}

function execCommand(command, options = {}) {
  try {
    return execSync(command, { stdio: 'pipe', encoding: 'utf-8', ...options })
  } catch (error) {
    console.error(`Command failed: ${command}`)
    console.error(`Error: ${error.message}`)
    return null
  }
}

function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve)
  })
}

async function getDatabaseUrl() {
  // Check if DATABASE_URL exists in .env.local
  const envPath = path.join(process.cwd(), '.env.local')
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8')
    const match = envContent.match(/DATABASE_URL=(.+)/)
    if (match && match[1]) {
      return match[1].trim()
    }
  }

  log('❌ DATABASE_URL not found in .env.local', colors.red)
  process.exit(1)
}

async function dropDatabase(dbUrl) {
  // Parse database URL
  const urlMatch = dbUrl.match(/postgresql:\/\/([^@]+)@([^:/]+)(?::(\d+))?\/(.+)/)
  if (!urlMatch) {
    log('❌ Invalid DATABASE_URL format', colors.red)
    return false
  }

  const [, userAuth, host, port, dbName] = urlMatch
  const user = userAuth.split(':')[0]
  const psqlBase = `psql -h ${host || 'localhost'} -p ${port || 5432}`
  const psqlAuth = user ? `-U ${user}` : ''

  log(`Dropping database '${dbName}'...`, colors.yellow)

  // First, terminate all connections to the database
  execCommand(
    `${psqlBase} ${psqlAuth} postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${dbName}' AND pid <> pg_backend_pid();"`,
  )

  // Drop the database
  const dropResult = execCommand(`${psqlBase} ${psqlAuth} postgres -c "DROP DATABASE IF EXISTS ${dbName};"`)
  if (dropResult === null) {
    log(`⚠️  Could not drop database (it might not exist)`, colors.yellow)
  } else {
    log(`✓ Database '${dbName}' dropped`, colors.green)
  }

  // Create the database again
  log(`Creating database '${dbName}'...`, colors.yellow)
  const createResult = execCommand(`${psqlBase} ${psqlAuth} postgres -c "CREATE DATABASE ${dbName};"`)
  if (createResult === null) {
    log(`❌ Failed to create database`, colors.red)
    return false
  }

  log(`✓ Database '${dbName}' created`, colors.green)
  return true
}

async function main() {
  log(`${colors.bright}${colors.magenta}🔄 SecureBot Database Reset${colors.reset}\n`)

  log(`${colors.bright}${colors.red}⚠️  WARNING: This will DELETE ALL DATA in your database!${colors.reset}`)
  const confirm = await question('\nAre you sure you want to continue? (yes/y/no): ')

  if (confirm.toLowerCase() !== 'yes' && confirm.toLowerCase() !== 'y') {
    log('\n✅ Database reset cancelled', colors.green)
    rl.close()
    return
  }

  // Get database URL
  const dbUrl = await getDatabaseUrl()

  log('\n🗑️  Resetting database...', colors.blue)

  // Drop and recreate database
  if (!(await dropDatabase(dbUrl))) {
    rl.close()
    process.exit(1)
  }

  // Run migrations
  log('\n🔄 Applying schema...', colors.blue)
  try {
    execSync(`DATABASE_URL="${dbUrl}" npx prisma db push --skip-generate`, { stdio: 'inherit' })
    log('✓ Database schema applied', colors.green)
  } catch (error) {
    log('❌ Failed to apply schema', colors.red)
    rl.close()
    process.exit(1)
  }

  // Run seeds if available
  const seedPath = path.join(process.cwd(), 'prisma', 'seed.ts')
  if (fs.existsSync(seedPath)) {
    log('\n🌱 Running seeds...', colors.blue)
    try {
      execSync(`DATABASE_URL="${dbUrl}" npx prisma db seed`, { stdio: 'inherit' })
      log('✓ Database seeded', colors.green)
    } catch (error) {
      log('⚠️  Failed to seed database', colors.yellow)
    }
  }

  log(`\n${colors.bright}${colors.green}✅ Database reset complete!${colors.reset}`)

  rl.close()
}

main().catch((error) => {
  log(`\n❌ Reset failed: ${error.message}`, colors.red)
  rl.close()
  process.exit(1)
})
