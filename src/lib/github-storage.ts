import fs from 'fs/promises'
import path from 'path'

interface GitHubInstallation {
  id: string
  accountLogin: string
  accountType: string
  installedAt: string
  userId?: string
  userEmail?: string
  lastRepoSync?: string
  lastPRSync?: string
}

const STORAGE_FILE = path.join(process.cwd(), '.github-installations.json')

export class GitHubInstallationStorage {
  private static async ensureFile() {
    try {
      await fs.access(STORAGE_FILE)
    } catch {
      await fs.writeFile(STORAGE_FILE, JSON.stringify({ installations: {} }))
    }
  }

  static async getInstallations(): Promise<Record<string, GitHubInstallation>> {
    await this.ensureFile()
    const data = await fs.readFile(STORAGE_FILE, 'utf-8')
    const parsed = JSON.parse(data)
    return parsed.installations || {}
  }

  static async getInstallationByUser(userEmail: string): Promise<GitHubInstallation | null> {
    const installations = await this.getInstallations()
    return Object.values(installations).find((inst) => inst.userEmail === userEmail) || null
  }

  static async saveInstallation(installation: GitHubInstallation): Promise<void> {
    await this.ensureFile()
    const installations = await this.getInstallations()
    installations[installation.id] = installation
    await fs.writeFile(STORAGE_FILE, JSON.stringify({ installations }, null, 2))
  }

  static async removeInstallation(installationId: string): Promise<void> {
    await this.ensureFile()
    const installations = await this.getInstallations()
    delete installations[installationId]
    await fs.writeFile(STORAGE_FILE, JSON.stringify({ installations }, null, 2))
  }
}
