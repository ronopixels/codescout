#!/usr/bin/env node

const { spawn, exec } = require('child_process')
const fs = require('fs')
const path = require('path')
const readline = require('readline')

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
}

const log = {
  info: (msg) => console.log(`${colors.blue}ℹ${colors.reset} ${msg}`),
  success: (msg) => console.log(`${colors.green}✓${colors.reset} ${msg}`),
  warning: (msg) => console.log(`${colors.yellow}⚠${colors.reset} ${msg}`),
  error: (msg) => console.log(`${colors.red}✗${colors.reset} ${msg}`),
  title: (msg) => console.log(`\n${colors.bright}${colors.magenta}${msg}${colors.reset}\n`),
}

// Check if command exists
function commandExists(command) {
  return new Promise((resolve) => {
    exec(`which ${command}`, (error) => {
      resolve(!error)
    })
  })
}

// Check environment variables
function checkEnvVars() {
  const requiredVars = [
    'DATABASE_URL',
    'NEXTAUTH_URL',
    'NEXTAUTH_SECRET',
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
    'GITHUB_CLIENT_ID',
    'GITHUB_CLIENT_SECRET',
    'GITHUB_APP_ID',
    'GITHUB_APP_PRIVATE_KEY',
  ]

  const optionalVars = ['GITHUB_APP_WEBHOOK_SECRET', 'STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY']

  const missing = []
  const warnings = []

  // Check .env.local file exists
  const envPath = path.join(process.cwd(), '.env.local')
  if (!fs.existsSync(envPath)) {
    log.error('No .env.local file found!')
    log.info('Copy .env.example to .env.local and fill in your values:')
    log.info('  cp .env.example .env.local')
    return false
  }

  // Read .env.local
  const envContent = fs.readFileSync(envPath, 'utf8')
  const envVars = {}
  envContent.split('\n').forEach((line) => {
    const match = line.match(/^([^#=]+)=(.*)$/)
    if (match) {
      envVars[match[1].trim()] = match[2].trim()
    }
  })

  // Check required vars
  requiredVars.forEach((varName) => {
    if (!envVars[varName] || envVars[varName] === '' || envVars[varName].includes('your-')) {
      missing.push(varName)
    }
  })

  // Check optional vars
  optionalVars.forEach((varName) => {
    if (!envVars[varName] || envVars[varName] === '' || envVars[varName].includes('your-')) {
      warnings.push(varName)
    }
  })

  if (missing.length > 0) {
    log.error('Missing required environment variables:')
    missing.forEach((v) => log.error(`  - ${v}`))
    return false
  }

  if (warnings.length > 0) {
    log.warning('Missing optional environment variables:')
    warnings.forEach((v) => log.warning(`  - ${v}`))
    log.warning('Some features may not work without these variables.')
  }

  return true
}

// Check ngrok installation and setup
async function checkNgrok() {
  const hasNgrok = await commandExists('ngrok')

  if (!hasNgrok) {
    log.warning('ngrok is not installed!')
    log.info('To receive GitHub webhooks locally, install ngrok:')
    log.info('')
    log.info('  macOS:    brew install ngrok/ngrok/ngrok')
    log.info('  Linux:    snap install ngrok')
    log.info('  Windows:  choco install ngrok')
    log.info('')
    log.info('Or download from: https://ngrok.com/download')
    log.info('')
    log.warning('Continuing without webhook support...')
    return false
  }

  // Check if ngrok is authenticated
  return new Promise((resolve) => {
    exec('ngrok config check', (error, stdout, stderr) => {
      if (error) {
        log.warning('ngrok is not authenticated!')
        log.info('To use ngrok, run:')
        log.info('  ngrok config add-authtoken YOUR_AUTH_TOKEN')
        log.info('')
        log.info('Get your free auth token from:')
        log.info('  https://dashboard.ngrok.com/get-started/your-authtoken')
        log.info('')
        log.warning('Continuing without webhook support...')
        resolve(false)
      } else {
        log.success('ngrok is installed and authenticated')
        resolve(true)
      }
    })
  })
}

// Check Node.js version
function checkNodeVersion() {
  const nodeVersion = process.version
  const major = parseInt(nodeVersion.split('.')[0].substring(1))

  if (major < 18) {
    log.error(`Node.js version ${nodeVersion} is too old. Please use Node.js 18 or later.`)
    return false
  }

  log.success(`Node.js ${nodeVersion} ✓`)
  return true
}

// Check if pnpm is installed
async function checkPnpm() {
  const hasPnpm = await commandExists('pnpm')

  if (!hasPnpm) {
    log.error('pnpm is not installed!')
    log.info('Install pnpm with:')
    log.info('  npm install -g pnpm')
    return false
  }

  log.success('pnpm is installed ✓')
  return true
}

// Check Python and pip
async function checkPython() {
  const hasPython = (await commandExists('python3')) || (await commandExists('python'))
  const hasPip = (await commandExists('pip3')) || (await commandExists('pip'))

  if (!hasPython) {
    log.error('Python is not installed!')
    log.info('Install Python 3.8+ from https://python.org')
    return false
  }

  if (!hasPip) {
    log.error('pip is not installed!')
    return false
  }

  log.success('Python and pip are installed ✓')
  return true
}

// Start development servers
async function startDevelopment(withNgrok) {
  log.title('🚀 Starting SecureBot Development Environment')

  const processes = []

  // Start Next.js
  log.info('Starting Next.js development server...')
  const nextProcess = spawn('pnpm', ['next-dev'], {
    stdio: 'inherit',
    shell: true,
  })
  processes.push(nextProcess)

  // Start FastAPI
  log.info('Starting FastAPI backend server...')
  const fastapiProcess = spawn('pnpm', ['fastapi-dev'], {
    stdio: 'inherit',
    shell: true,
  })
  processes.push(fastapiProcess)

  // Start ngrok if available
  if (withNgrok) {
    // Wait a bit for Next.js to start
    await new Promise((resolve) => setTimeout(resolve, 5000))

    log.info('Starting ngrok tunnel...')
    const ngrokProcess = spawn('ngrok', ['http', '3000'], {
      stdio: 'inherit',
      shell: true,
    })
    processes.push(ngrokProcess)

    log.info('')
    log.success('All services started!')
    log.info('')
    log.info('📝 Next steps for webhook development:')
    log.info('1. Look for the ngrok URL in the output (https://xxxxx.ngrok.io)')
    log.info('2. Update your GitHub App webhook URL to:')
    log.info('   https://YOUR_NGROK_URL.ngrok.io/api/github/webhook')
    log.info('3. Save the changes in GitHub App settings')
    log.info('')
    log.info('🔍 Debugging tools:')
    log.info('- ngrok inspector: http://127.0.0.1:4040')
    log.info('- Next.js app: http://localhost:3000')
    log.info('- FastAPI docs: http://localhost:5328/docs')
  } else {
    log.info('')
    log.success('Development servers started!')
    log.info('')
    log.info('🌐 Local URLs:')
    log.info('- Next.js app: http://localhost:3000')
    log.info('- FastAPI backend: http://localhost:5328')
    log.info('- API docs: http://localhost:5328/docs')
    log.info('')
    log.warning('GitHub webhooks are not available (ngrok not set up)')
  }

  log.info('')
  log.info('Press Ctrl+C to stop all services')
  log.info('')

  // Handle process cleanup
  process.on('SIGINT', () => {
    log.info('\nShutting down...')
    processes.forEach((p) => p.kill())
    process.exit(0)
  })

  // Keep the script running
  await new Promise(() => {})
}

// Main setup function
async function main() {
  console.clear()
  log.title('🔧 SecureBot Development Setup')

  // Run all checks
  const checks = [
    { name: 'Node.js version', fn: checkNodeVersion },
    { name: 'pnpm', fn: checkPnpm },
    { name: 'Python & pip', fn: checkPython },
    { name: 'Environment variables', fn: checkEnvVars },
  ]

  let allChecksPassed = true
  for (const check of checks) {
    const passed = await check.fn()
    if (!passed) {
      allChecksPassed = false
      if (check.name !== 'Environment variables') {
        log.error(`${check.name} check failed. Please fix the issue and try again.`)
        process.exit(1)
      }
    }
  }

  if (!allChecksPassed) {
    log.error('\nPlease fix the issues above and run this script again.')
    process.exit(1)
  }

  // Check optional tools
  log.title('📦 Checking Optional Tools')
  const hasNgrok = await checkNgrok()

  // Install dependencies if needed
  if (!fs.existsSync('node_modules')) {
    log.info('Installing npm dependencies...')
    await new Promise((resolve) => {
      const install = spawn('pnpm', ['install'], {
        stdio: 'inherit',
        shell: true,
      })
      install.on('close', resolve)
    })
  }

  // Setup database and run seed
  log.title('🗄️  Database Setup & Seed')
  log.info('Setting up database and running seed...')
  try {
    // First, ensure database is set up
    await new Promise((resolve, reject) => {
      const dbSetup = spawn('pnpm', ['db:setup'], {
        stdio: 'inherit',
        shell: true,
      })
      dbSetup.on('close', (code) => {
        if (code === 0) {
          log.success('Database setup completed!')
          resolve()
        } else {
          log.warning('Database setup completed with warnings (this is usually OK)')
          resolve()
        }
      })
      dbSetup.on('error', reject)
    })

    // Then run the seed
    await new Promise((resolve, reject) => {
      const seed = spawn('pnpm', ['db:seed'], {
        stdio: 'inherit',
        shell: true,
      })
      seed.on('close', (code) => {
        if (code === 0) {
          log.success('Database seed completed successfully!')
          resolve()
        } else {
          log.warning('Database seed completed with warnings (this is usually OK)')
          resolve()
        }
      })
      seed.on('error', reject)
    })
  } catch (error) {
    log.warning('Database setup/seed failed, but continuing with development...')
    log.warning('You can run "pnpm db:setup" and "pnpm db:seed" manually later if needed.')
  }

  // Start development
  await startDevelopment(hasNgrok)
}

// Run the setup
main().catch((error) => {
  log.error('Setup failed:', error.message)
  process.exit(1)
})
