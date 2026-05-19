import fs from 'fs/promises'
import path from 'path'

interface Repository {
  id: string
  name: string
  description: string
  visibility: 'private' | 'public'
  prScanningEnabled: boolean
  url: string
  defaultBranch: string
  owner: string
  createdAt: string
  updatedAt: string
  lastSyncedAt: string
}

interface PullRequest {
  id: string
  number: number
  title: string
  repository: string
  author: string
  state: string
  draft: boolean
  createdAt: string
  updatedAt: string
  url: string
}

const REPOS_FILE = path.join(process.cwd(), '.github-repositories.json')
const PRS_FILE = path.join(process.cwd(), '.github-pull-requests.json')

export class RepositoryStorage {
  private static async ensureFile(file: string) {
    try {
      await fs.access(file)
    } catch {
      await fs.writeFile(file, JSON.stringify({ data: {} }))
    }
  }

  // Repository methods
  static async getRepositories(userEmail: string): Promise<Repository[]> {
    await this.ensureFile(REPOS_FILE)
    const data = await fs.readFile(REPOS_FILE, 'utf-8')
    const parsed = JSON.parse(data)
    return parsed.data[userEmail] || []
  }

  static async saveRepositories(userEmail: string, repositories: Repository[]): Promise<void> {
    await this.ensureFile(REPOS_FILE)
    const data = await fs.readFile(REPOS_FILE, 'utf-8')
    const parsed = JSON.parse(data)
    parsed.data[userEmail] = repositories
    await fs.writeFile(REPOS_FILE, JSON.stringify(parsed, null, 2))
  }

  // Pull Request methods
  static async getPullRequests(userEmail: string): Promise<PullRequest[]> {
    await this.ensureFile(PRS_FILE)
    const data = await fs.readFile(PRS_FILE, 'utf-8')
    const parsed = JSON.parse(data)
    return parsed.data[userEmail] || []
  }

  static async savePullRequests(userEmail: string, pullRequests: PullRequest[]): Promise<void> {
    await this.ensureFile(PRS_FILE)
    const data = await fs.readFile(PRS_FILE, 'utf-8')
    const parsed = JSON.parse(data)
    parsed.data[userEmail] = pullRequests
    await fs.writeFile(PRS_FILE, JSON.stringify(parsed, null, 2))
  }
}
