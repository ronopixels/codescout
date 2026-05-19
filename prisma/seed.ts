const { PrismaClient } = require('@prisma/client')

const prismaClient = new PrismaClient()

async function main() {
  console.log('🌱 Starting comprehensive database seed...')

  console.log('✅ Default organization will be created when first user signs up')

  console.log('✅ Integration configurations will be created when integrations are set up')

  // Create test organization and team members
  let testOrg = await prismaClient.organization.findFirst({
    where: { slug: 'test-org' },
  })

  if (!testOrg) {
    // Create a test user first
    const user = await prismaClient.user.create({
      data: {
        email: 'admin@test.com',
        name: 'Test Admin',
      },
    })

    testOrg = await prismaClient.organization.create({
      data: {
        name: 'Test Organization',
        slug: 'test-org',
        ownerId: user.id,
      },
    })

    // Add the user as an organization member
    await prismaClient.organizationMember.create({
      data: {
        organizationId: testOrg.id,
        userId: user.id,
        role: 'owner',
        status: 'active',
      },
    })

    console.log('✅ Created test organization and admin user')
  }

  console.log('\n🎉 Comprehensive seed completed successfully!')
  console.log('\nNote: Users should sign up through the authentication flow.')
  console.log('The default organization will be assigned to the first user who signs up.')
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prismaClient.$disconnect()
  })
