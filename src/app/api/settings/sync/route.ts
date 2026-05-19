import { getServerSession } from 'next-auth'
import { NextRequest, NextResponse } from 'next/server'

// Temporary storage for sync settings
const syncSettingsStorage = new Map<string, any>()

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession()
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get stored settings or return defaults
    const settings = syncSettingsStorage.get(session.user.email) || {
      syncFrequencyMinutes: 1440, // Default 24 hours
      autoSync: true,
      lastRepoSync: null,
      lastPRSync: null,
    }

    return NextResponse.json(settings)
  } catch (error) {
    console.error('Error fetching sync settings:', error)
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession()
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { syncFrequencyMinutes, autoSync } = body

    // Validate sync frequency
    if (syncFrequencyMinutes && (syncFrequencyMinutes < 5 || syncFrequencyMinutes > 10080)) {
      return NextResponse.json({ error: 'Sync frequency must be between 5 minutes and 7 days' }, { status: 400 })
    }

    // Get existing settings
    const currentSettings = syncSettingsStorage.get(session.user.email) || {
      syncFrequencyMinutes: 1440,
      autoSync: true,
      lastRepoSync: null,
      lastPRSync: null,
    }

    // Update settings
    const updatedSettings = {
      ...currentSettings,
      syncFrequencyMinutes: syncFrequencyMinutes || currentSettings.syncFrequencyMinutes,
      autoSync: autoSync !== undefined ? autoSync : currentSettings.autoSync,
      updatedAt: new Date().toISOString(),
    }

    // Store settings
    syncSettingsStorage.set(session.user.email, updatedSettings)

    return NextResponse.json({
      success: true,
      settings: updatedSettings,
    })
  } catch (error) {
    console.error('Error updating sync settings:', error)
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 })
  }
}
