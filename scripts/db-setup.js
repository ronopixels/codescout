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
    return null
  }
}

function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve)
  })
}

async function checkPostgreSQL() {
  log('\n🔍 Checking PostgreSQL installation...', colors.blue)

  const psqlVersion = execCommand('psql --version')
  if (!psqlVersion) {
    log('❌ PostgreSQL is not installed!', colors.red)
    log('\nPlease install PostgreSQL first:', colors.yellow)
    log('  macOS: brew install postgresql', colors.yellow)
    log('  Ubuntu: sudo apt-get install postgresql', colors.yellow)
    log('  Windows: Download from https://www.postgresql.org/download/', colors.yellow)
    return false
  }

  log(`✓ PostgreSQL found: ${psqlVersion.trim()}`, colors.green)
  return true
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

  // If not found, ask user
  log('\n📝 Database configuration not found in .env.local', colors.yellow)
  const dbUrl = await question('Enter your DATABASE_URL (or press Enter for default): ')
  return dbUrl || 'postgresql://localhost:5432/codescout_dev'
}

async function createDatabase(dbUrl) {
  log('\n🗄️  Setting up database...', colors.blue)

  // Parse database URL
  const urlMatch = dbUrl.match(/postgresql:\/\/(?:([^:]+):([^@]+)@)?([^:/]+)(?::(\d+))?\/(.+)/)
  if (!urlMatch) {
    log('❌ Invalid DATABASE_URL format', colors.red)
    return false
  }

  const [, user, password, host, port, dbName] = urlMatch
  const psqlBase = `psql -h ${host || 'localhost'} -p ${port || 5432}`
  const psqlAuth = user ? `-U ${user}` : ''

  // Check if database exists
  const dbExists = execCommand(`${psqlBase} ${psqlAuth} -lqt | cut -d \\| -f 1 | grep -qw ${dbName}`)

  if (!dbExists) {
    log(`Creating database '${dbName}'...`, colors.yellow)
    const createResult = execCommand(`${psqlBase} ${psqlAuth} -c "CREATE DATABASE ${dbName};"`)
    if (createResult === null) {
      log(`❌ Failed to create database. You may need to create it manually:`, colors.red)
      log(`   createdb ${dbName}`, colors.yellow)
      return false
    }
    log(`✓ Database '${dbName}' created successfully`, colors.green)
  } else {
    log(`✓ Database '${dbName}' already exists`, colors.green)
  }

  return true
}

async function runMigrations() {
  log('\n🔄 Running Prisma migrations...', colors.blue)

  try {
    // Generate Prisma client
    log('Generating Prisma client...', colors.yellow)
    execSync('npx prisma generate', { stdio: 'inherit' })

    // Push schema to database
    log('Pushing schema to database...', colors.yellow)
    execSync('npx prisma db push', { stdio: 'inherit' })

    log('✓ Database schema applied successfully', colors.green)
    return true
  } catch (error) {
    log('❌ Failed to apply database schema', colors.red)
    console.error(error.message)
    return false
  }
}

async function seedDatabase() {
  const seedPath = path.join(process.cwd(), 'prisma', 'seed.ts')
  if (fs.existsSync(seedPath)) {
    log('\n🌱 Running database seeds...', colors.blue)
    try {
      execSync('npx prisma db seed', { stdio: 'inherit' })
      log('✓ Database seeded successfully', colors.green)
    } catch (error) {
      log('⚠️  Failed to seed database (this is optional)', colors.yellow)
    }
  }
}

async function main() {
  log(`${colors.bright}${colors.magenta}🚀 SecureBot Database Setup${colors.reset}\n`)

  // Check PostgreSQL
  if (!(await checkPostgreSQL())) {
    rl.close()
    process.exit(1)
  }

  // Get database URL
  const dbUrl = await getDatabaseUrl()

  // Update .env.local if needed
  const envPath = path.join(process.cwd(), '.env.local')
  if (!fs.existsSync(envPath) || !fs.readFileSync(envPath, 'utf-8').includes('DATABASE_URL=')) {
    log('\n📝 Updating .env.local with DATABASE_URL...', colors.blue)
    const envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf-8') : ''
    fs.writeFileSync(envPath, `${envContent}\n# Database\nDATABASE_URL=${dbUrl}\n`)
    log('✓ Updated .env.local', colors.green)
  }

  // Create database
  if (!(await createDatabase(dbUrl))) {
    rl.close()
    process.exit(1)
  }

  // Run migrations
  if (!(await runMigrations())) {
    rl.close()
    process.exit(1)
  }

  // Seed database
  await seedDatabase()

  log(`\n${colors.bright}${colors.green}✅ Database setup complete!${colors.reset}`)
  log('\nYou can now run:', colors.blue)
  log('  pnpm dev', colors.yellow)

  rl.close()
}

main().catch((error) => {
  log(`\n❌ Setup failed: ${error.message}`, colors.red)
  rl.close()
  process.exit(1)
})
