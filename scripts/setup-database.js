#!/usr/bin/env node

const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const readline = require('readline')

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
})

function question(query) {
  return new Promise((resolve) => rl.question(query, resolve))
}

async function setupDatabase() {
  console.log('🔧 SecureBot Database Setup\n')

  // Check if PostgreSQL is installed
  try {
    execSync('which psql', { stdio: 'ignore' })
  } catch (error) {
    console.error('❌ PostgreSQL is not installed.')
    console.log('Please install PostgreSQL first:')
    console.log('  macOS: brew install postgresql')
    console.log('  Ubuntu: sudo apt-get install postgresql')
    process.exit(1)
  }

  // Check if PostgreSQL is running
  try {
    execSync('pg_isready', { stdio: 'ignore' })
  } catch (error) {
    console.log('⚠️  PostgreSQL is not running. Starting it...')
    try {
      if (process.platform === 'darwin') {
        execSync('brew services start postgresql', { stdio: 'inherit' })
      } else {
        execSync('sudo systemctl start postgresql', { stdio: 'inherit' })
      }
      console.log('✅ PostgreSQL started successfully.')
    } catch (startError) {
      console.error('❌ Failed to start PostgreSQL. Please start it manually.')
      process.exit(1)
    }
  }

  // Database configuration
  const dbName = (await question('Database name (default: codescout_dev): ')) || 'codescout_dev'
  const dbUser = (await question('Database user (default: current user): ')) || process.env.USER
  const dbPassword = await question('Database password (leave empty for no password): ')
  const dbHost = (await question('Database host (default: localhost): ')) || 'localhost'
  const dbPort = (await question('Database port (default: 5432): ')) || '5432'

  // Construct DATABASE_URL
  const databaseUrl = dbPassword
    ? `postgresql://${dbUser}:${dbPassword}@${dbHost}:${dbPort}/${dbName}`
    : `postgresql://${dbUser}@${dbHost}:${dbPort}/${dbName}`

  console.log('\n📝 Creating database...')

  // Create database
  try {
    execSync(`createdb -h ${dbHost} -p ${dbPort} -U ${dbUser} ${dbName}`, { stdio: 'inherit' })
    console.log('✅ Database created successfully.')
  } catch (error) {
    if (error.message.includes('already exists')) {
      console.log('ℹ️  Database already exists.')
    } else {
      console.error('❌ Failed to create database:', error.message)
      process.exit(1)
    }
  }

  // Update .env.local file
  console.log('\n📝 Updating .env.local file...')
  const envPath = path.join(__dirname, '..', '.env.local')
  let envContent = ''

  if (fs.existsSync(envPath)) {
    envContent = fs.readFileSync(envPath, 'utf8')
    // Remove existing DATABASE_URL if present
    envContent = envContent.replace(/DATABASE_URL=.*/g, '')
  }

  // Add DATABASE_URL
  if (!envContent.endsWith('\n') && envContent.length > 0) {
    envContent += '\n'
  }
  envContent += `DATABASE_URL=${databaseUrl}\n`

  fs.writeFileSync(envPath, envContent)
  console.log('✅ .env.local updated with DATABASE_URL')

  // Create tables
  console.log('\n🏗️  Creating database tables...')
  const schemaPath = path.join(__dirname, '..', 'database-schema.sql')

  if (fs.existsSync(schemaPath)) {
    try {
      execSync(`psql ${databaseUrl} -f ${schemaPath}`, { stdio: 'inherit' })
      console.log('✅ Database tables created successfully.')
    } catch (error) {
      console.error('❌ Failed to create tables:', error.message)
      console.log('You can manually run: psql ' + databaseUrl + ' -f database-schema.sql')
    }
  } else {
    console.log('⚠️  database-schema.sql not found. Skipping table creation.')
  }

  console.log('\n✨ Database setup complete!')
  console.log(`\nYour DATABASE_URL is: ${databaseUrl}`)
  console.log('\nYou can now run the application with: pnpm dev')

  rl.close()
}

setupDatabase().catch((error) => {
  console.error('Setup failed:', error)
  rl.close()
  process.exit(1)
})
