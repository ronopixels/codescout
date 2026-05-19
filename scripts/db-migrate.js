#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m'
};

function log(message, color = '') {
  console.log(`${color}${message}${colors.reset}`);
}

async function main() {
  log(`${colors.bright}${colors.magenta}🔄 SecureBot Database Migration${colors.reset}\n`);
  
  // Check if .env.local exists
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) {
    log('❌ .env.local not found. Please run "pnpm db:setup" first.', colors.red);
    process.exit(1);
  }
  
  // Check DATABASE_URL
  const envContent = fs.readFileSync(envPath, 'utf-8');
  if (!envContent.includes('DATABASE_URL=')) {
    log('❌ DATABASE_URL not found in .env.local. Please run "pnpm db:setup" first.', colors.red);
    process.exit(1);
  }
  
  try {
    // Generate Prisma client
    log('🔧 Generating Prisma client...', colors.blue);
    execSync('npx prisma generate', { stdio: 'inherit' });
    
    // Run migrations
    log('\n🚀 Running database migrations...', colors.blue);
    execSync('npx prisma db push', { stdio: 'inherit' });
    
    log(`\n${colors.bright}${colors.green}✅ Migrations complete!${colors.reset}`);
  } catch (error) {
    log(`\n❌ Migration failed: ${error.message}`, colors.red);
    process.exit(1);
  }
}

main();