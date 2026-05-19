import jwt from 'jsonwebtoken'
import crypto from 'crypto'

// Type definitions for better type safety
export interface CheckRunData {
  name: string
  head_sha: string
  status: 'queued' | 'in_progress' | 'completed'
  conclusion?: 'success' | 'failure' | 'neutral' | 'cancelled' | 'skipped' | 'timed_out' | 'action_required'
  output?: {
    title: string
    summary: string
    text?: string
  }
}

export interface InstallationData {
  id: number
  account: {
    login: string
    type: string
    avatar_url?: string
  }
  repository_selection: string
  permissions: Record<string, string>
}

export interface RepositoryData {
  id: number
  name: string
  full_name: string
  html_url: string
  description?: string
  private: boolean
  default_branch: string
  owner: {
    login: string
    type: string
    avatar_url?: string
  }
  created_at: string
  updated_at: string
}

export interface PullRequestData {
  id: number
  number: number
  title: string
  state: 'open' | 'closed'
  user: {
    login: string
    avatar_url: string
  }
  html_url: string
  body?: string
  head: {
    ref: string
    sha: string
  }
  base: {
    ref: string
  }
  created_at: string
  updated_at: string
  changed_files?: number
  additions?: number
  deletions?: number
}

/**
 * Comprehensive GitHub App service for secure API access
 * Handles JWT authentication, installation tokens, and GitHub API operations
 */
export class GitHubApp {
  private appId: string
  private privateKey: string
  private clientId: string
  private clientSecret: string
  private jwtToken: string | null = null
  private jwtExpiry: number = 0

  constructor() {
    this.appId = process.env.GITHUB_APP_ID || ''
    this.privateKey = (process.env.GITHUB_APP_PRIVATE_KEY || '').replace(/\\n/g, '\n')
    this.clientId = process.env.GITHUB_APP_CLIENT_ID || ''
    this.clientSecret = process.env.GITHUB_APP_CLIENT_SECRET || ''

    if (!this.appId || !this.privateKey) {
      throw new Error('GitHub App credentials not configured')
    }

    console.log('🔧 GitHubApp service initialized:', {
      appId: this.appId,
      hasPrivateKey: !!this.privateKey,
      hasClientId: !!this.clientId,
    })
  }

  /**
   * Generate JWT token for GitHub App authentication
   * @returns Promise<string> JWT token valid for 9 minutes
   */
  async generateJWT(): Promise<string> {
    const now = Math.floor(Date.now() / 1000)

    // Return cached JWT if still valid (with 60 second buffer)
    if (this.jwtToken && now < this.jwtExpiry - 60) {
      console.log('🔑 Using cached JWT token')
      return this.jwtToken
    }

    console.log('🔑 Generating new JWT token for GitHub App')

    const payload = {
      iat: now - 60, // Issued 60 seconds ago to handle clock drift
      exp: now + 540, // Expires in 9 minutes (GitHub max is 10 minutes)
      iss: this.appId,
    }

    try {
      this.jwtToken = jwt.sign(payload, this.privateKey, { algorithm: 'RS256' })
      this.jwtExpiry = payload.exp

      console.log('✅ JWT token generated successfully, expires at:', new Date(payload.exp * 1000).toISOString())
      return this.jwtToken
    } catch (error) {
      console.error('❌ Failed to generate JWT token:', error)
      throw new Error(`Failed to generate JWT token: ${error}`)
    }
  }

  /**
   * Get all GitHub App installations
   * @returns Promise<InstallationData[]> List of installations
   */
  async getInstallations(): Promise<InstallationData[]> {
    console.log('📱 Fetching GitHub App installations')

    const token = await this.generateJWT()

    const response = await fetch('https://api.github.com/app/installations', {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'CodeScout-App',
      },
    })

    if (!response.ok) {
      const error = await response.text()
      console.error('❌ Failed to fetch installations:', response.status, error)
      throw new Error(`Failed to get installations: ${response.status} - ${error}`)
    }

    const installations = await response.json()
    console.log(`✅ Found ${installations.length} GitHub App installations`)

    return installations
  }

  /**
   * Get installation-specific access token
   * @param installationId Installation ID
   * @returns Promise<{token: string, expires_at: string}> Access token with expiry
   */
  async getInstallationAccessToken(installationId: string): Promise<{ token: string; expires_at: string }> {
    console.log('🔐 Getting installation access token for installation:', installationId)

    const jwtToken = await this.generateJWT()

    const response = await fetch(`https://api.github.com/app/installations/${installationId}/access_tokens`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${jwtToken}`,
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'CodeScout-App',
      },
    })

    if (!response.ok) {
      const error = await response.text()
      console.error(`❌ Failed to get installation token for ${installationId}:`, response.status, error)
      throw new Error(`Failed to get installation token: ${response.status} - ${error}`)
    }

    const tokenData = await response.json()
    console.log(`✅ Installation token obtained, expires at:`, tokenData.expires_at)

    return tokenData
  }

  /**
   * Get repositories accessible to installation with pagination support
   * @param installationToken Installation access token
   * @param page Page number (default: 1)
   * @param perPage Items per page (default: 100, max: 100)
   * @returns Promise<{repositories: RepositoryData[], total_count: number}> Repository data with pagination info
   */
  async getInstallationRepositories(
    installationToken: string,
    page: number = 1,
    perPage: number = 100,
  ): Promise<{ repositories: RepositoryData[]; total_count: number }> {
    console.log(`📚 Fetching installation repositories (page ${page}, ${perPage} per page)`)

    const response = await fetch(`https://api.github.com/installation/repositories?per_page=${perPage}&page=${page}`, {
      headers: {
        Authorization: `token ${installationToken}`,
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'CodeScout-App',
      },
    })

    if (!response.ok) {
      const error = await response.text()
      console.error('❌ Failed to fetch installation repositories:', response.status, error)
      throw new Error(`Failed to get repositories: ${response.status} - ${error}`)
    }

    const data = await response.json()
    console.log(`✅ Fetched ${data.repositories?.length || 0} repositories (total: ${data.total_count || 0})`)

    return data
  }

  /**
   * Get specific repository details
   * @param installationToken Installation access token
   * @param owner Repository owner
   * @param repo Repository name
   * @returns Promise<RepositoryData> Repository details
   */
  async getRepository(installationToken: string, owner: string, repo: string): Promise<RepositoryData> {
    console.log(`📖 Fetching repository details: ${owner}/${repo}`)

    const response = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: {
        Authorization: `token ${installationToken}`,
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'CodeScout-App',
      },
    })

    if (!response.ok) {
      const error = await response.text()
      console.error(`❌ Failed to fetch repository ${owner}/${repo}:`, response.status, error)
      throw new Error(`Failed to get repository: ${response.status} - ${error}`)
    }

    const repoData = await response.json()
    console.log(`✅ Repository details fetched for ${owner}/${repo}`)

    return repoData
  }

  /**
   * Get pull requests for a repository with pagination support
   * @param installationToken Installation access token
   * @param owner Repository owner
   * @param repo Repository name
   * @param state PR state filter (default: 'open')
   * @param page Page number (default: 1)
   * @param perPage Items per page (default: 100)
   * @returns Promise<PullRequestData[]> Array of pull request data
   */
  async getPullRequests(
    installationToken: string,
    owner: string,
    repo: string,
    state: 'open' | 'closed' | 'all' = 'open',
    page: number = 1,
    perPage: number = 100,
  ): Promise<PullRequestData[]> {
    console.log(`📋 Fetching ${state} pull requests for ${owner}/${repo} (page ${page})`)

    const response = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/pulls?state=${state}&per_page=${perPage}&page=${page}`,
      {
        headers: {
          Authorization: `token ${installationToken}`,
          Accept: 'application/vnd.github.v3+json',
          'User-Agent': 'CodeScout-App',
        },
      },
    )

    if (!response.ok) {
      const error = await response.text()
      console.error(`❌ Failed to fetch pull requests for ${owner}/${repo}:`, response.status, error)
      throw new Error(`Failed to get pull requests: ${response.status} - ${error}`)
    }

    const pullRequests = await response.json()
    console.log(`✅ Fetched ${pullRequests.length} pull requests for ${owner}/${repo}`)

    return pullRequests
  }

  /**
   * Create a GitHub Check Run for security scan results
   * @param installationToken Installation access token
   * @param owner Repository owner
   * @param repo Repository name
   * @param data Check run data
   * @returns Promise<any> Check run response
   */
  async createCheckRun(installationToken: string, owner: string, repo: string, data: CheckRunData): Promise<any> {
    console.log(`🔍 Creating check run for ${owner}/${repo}: ${data.name}`)

    const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/check-runs`, {
      method: 'POST',
      headers: {
        Authorization: `token ${installationToken}`,
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'CodeScout-App',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    })

    if (!response.ok) {
      const error = await response.text()
      console.error(`❌ Failed to create check run for ${owner}/${repo}:`, response.status, error)
      throw new Error(`Failed to create check run: ${response.status} - ${error}`)
    }

    const checkRun = await response.json()
    console.log(`✅ Check run created for ${owner}/${repo}: ${checkRun.id}`)

    return checkRun
  }

  /**
   * Verify GitHub webhook signature for security
   * @param payload Raw webhook payload
   * @param signature GitHub signature header
   * @param secret Webhook secret
   * @returns boolean True if signature is valid
   */
  verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
    console.log('🔐 Verifying webhook signature')

    try {
      const expectedSignature = `sha256=${crypto.createHmac('sha256', secret).update(payload).digest('hex')}`
      const isValid = crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))

      if (isValid) {
        console.log('✅ Webhook signature verified successfully')
      } else {
        console.warn('⚠️  Webhook signature verification failed')
      }

      return isValid
    } catch (error) {
      console.error('❌ Error verifying webhook signature:', error)
      return false
    }
  }

  /**
   * Get all repositories across all pages
   * @param installationToken Installation access token
   * @returns Promise<RepositoryData[]> All repositories
   */
  async getAllRepositories(installationToken: string): Promise<RepositoryData[]> {
    console.log('📚 Fetching all repositories across pages')

    let allRepositories: RepositoryData[] = []
    let page = 1
    let hasMore = true

    while (hasMore) {
      try {
        const response = await this.getInstallationRepositories(installationToken, page, 100)
        allRepositories.push(...response.repositories)

        // Check if there are more pages
        hasMore = response.repositories.length === 100
        page++

        // Safety limit to prevent infinite loops
        if (page > 50) {
          console.warn('⚠️  Reached maximum page limit (50) for repository fetching')
          break
        }
      } catch (error) {
        console.error(`❌ Error fetching repositories page ${page}:`, error)
        break
      }
    }

    console.log(`✅ Fetched ${allRepositories.length} total repositories across ${page - 1} pages`)
    return allRepositories
  }

  /**
   * Get all pull requests for a repository across all pages
   * @param installationToken Installation access token
   * @param owner Repository owner
   * @param repo Repository name
   * @param state PR state filter
   * @returns Promise<PullRequestData[]> All pull requests
   */
  async getAllPullRequests(
    installationToken: string,
    owner: string,
    repo: string,
    state: 'open' | 'closed' | 'all' = 'open',
  ): Promise<PullRequestData[]> {
    console.log(`📋 Fetching all ${state} pull requests for ${owner}/${repo}`)

    let allPullRequests: PullRequestData[] = []
    let page = 1
    let hasMore = true

    while (hasMore) {
      try {
        const pullRequests = await this.getPullRequests(installationToken, owner, repo, state, page, 100)
        allPullRequests.push(...pullRequests)

        // Check if there are more pages
        hasMore = pullRequests.length === 100
        page++

        // Safety limit to prevent infinite loops
        if (page > 20) {
          console.warn(`⚠️  Reached maximum page limit (20) for PR fetching in ${owner}/${repo}`)
          break
        }
      } catch (error) {
        console.error(`❌ Error fetching pull requests page ${page} for ${owner}/${repo}:`, error)
        break
      }
    }

    console.log(`✅ Fetched ${allPullRequests.length} total pull requests for ${owner}/${repo}`)
    return allPullRequests
  }
}

// Export singleton instance
let githubAppInstance: GitHubApp | null = null

export function getGitHubApp(): GitHubApp {
  if (!githubAppInstance) {
    githubAppInstance = new GitHubApp()
  }
  return githubAppInstance
}
