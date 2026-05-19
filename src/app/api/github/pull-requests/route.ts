import { auth } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'
import { GitHubDatabaseService } from '@/lib/db/github-db'

/**
 * GET /api/github/pull-requests
 * Get paginated pull requests for an organization
 *
 * Query Parameters:
 * - organizationId: Required organization ID
 * - page: Optional page number (defaults to 1)
 * - limit: Optional limit per page (defaults to 10)
 * - state: Optional PR state filter (open, closed, all) - defaults to 'all'
 * - repository: Optional repository filter (full name like 'owner/repo')
 * - author: Optional author filter (username)
 *
 * Returns:
 * - pullRequests: Array of pull request data
 * - pagination: Pagination metadata
 */
export async function GET(request: NextRequest) {
  console.log('🎯 [API] GET /api/github/pull-requests')

  try {
    // Authentication check
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      console.warn('❌ Unauthorized access attempt to pull requests endpoint')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Extract and validate parameters
    const { searchParams } = new URL(request.url)
    const organizationId = searchParams.get('organizationId')
    const page = parseInt(searchParams.get('page') || '1', 10)
    const limit = parseInt(searchParams.get('limit') || '10', 10)
    const state = (searchParams.get('state') || 'all') as 'open' | 'closed' | 'all'
    const repository = searchParams.get('repository')
    const author = searchParams.get('author')

    if (!organizationId) {
      console.warn('❌ Missing organizationId parameter')
      return NextResponse.json({ error: 'Organization ID is required' }, { status: 400 })
    }

    console.log(
      `📋 Fetching pull requests for organization: ${organizationId} (page: ${page}, limit: ${limit}, state: ${state}${repository ? `, repository: ${repository}` : ''}${author ? `, author: ${author}` : ''})`,
    )

    // Verify user access to organization
    const userMember = await GitHubDatabaseService.getUserOrganizationMember(userId, organizationId)
    if (!userMember) {
      console.warn(`❌ User ${userId} denied access to organization: ${organizationId}`)
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Get pull requests from database
    const allPullRequests = await GitHubDatabaseService.getPullRequests(organizationId)

    // Filter by state and repository if needed
    let filteredPullRequests = state === 'all' ? allPullRequests : allPullRequests.filter((pr) => pr.state === state)

    // Filter by repository if specified
    if (repository) {
      filteredPullRequests = filteredPullRequests.filter((pr) => {
        const repoFullName = (pr as any).repository?.fullName || (pr as any).repository?.name || ''
        return repoFullName === repository
      })
    }

    // Filter by author if specified
    if (author) {
      filteredPullRequests = filteredPullRequests.filter((pr) => {
        return pr.authorUsername === author
      })
    }

    // Sort by created date (newest first)
    const sortedPullRequests = filteredPullRequests.sort(
      (a, b) =>
        new Date(b.githubCreatedAt || b.createdAt).getTime() - new Date(a.githubCreatedAt || a.createdAt).getTime(),
    )

    // Calculate pagination
    const totalItems = sortedPullRequests.length
    const totalPages = Math.ceil(totalItems / limit)
    const startIndex = (page - 1) * limit
    const endIndex = startIndex + limit
    const paginatedPullRequests = sortedPullRequests.slice(startIndex, endIndex)

    // Transform data for frontend
    const transformedPullRequests = paginatedPullRequests.map((pr) => ({
      id: pr.id,
      number: pr.number,
      title: pr.title,
      state: pr.state,
      author: pr.authorUsername || 'Unknown',
      author_avatar: pr.authorAvatar || '',
      created_at: pr.githubCreatedAt || pr.createdAt,
      updated_at: pr.githubUpdatedAt || pr.updatedAt,
      url: pr.url,
      repository: (pr as any).repository?.fullName || (pr as any).repository?.name || 'Unknown',
      repositoryUrl: (pr as any).repository?.url || '',
      headRef: pr.headRef,
      baseRef: pr.baseRef,
      description: pr.description || '',
    }))

    console.log(`✅ Retrieved ${paginatedPullRequests.length} pull requests (page ${page}/${totalPages})`)

    return NextResponse.json({
      pullRequests: transformedPullRequests,
      pagination: {
        currentPage: page,
        totalPages,
        totalItems,
        itemsPerPage: limit,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
      state,
      fetchedAt: new Date().toISOString(),
    })
  } catch (error) {
    console.error('❌ Error fetching pull requests:', error)
    return NextResponse.json({ error: 'Failed to fetch pull requests' }, { status: 500 })
  }
}
