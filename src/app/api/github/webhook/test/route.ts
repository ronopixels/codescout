import { NextRequest, NextResponse } from 'next/server'

// Test endpoint to verify webhook setup
export async function GET(request: NextRequest) {
  return NextResponse.json({
    status: 'ok',
    message: 'GitHub webhook endpoint is ready',
    timestamp: new Date().toISOString(),
  })
}

export async function POST(request: NextRequest) {
  const event = request.headers.get('x-github-event')
  const deliveryId = request.headers.get('x-github-delivery')

  console.log('Test webhook received:', {
    event,
    deliveryId,
    headers: Object.fromEntries(request.headers.entries()),
  })

  return NextResponse.json({
    success: true,
    message: 'Test webhook received',
    event,
    deliveryId,
  })
}
