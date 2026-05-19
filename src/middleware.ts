import { auth } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'

export default auth((req: NextRequest) => {
  // Add any additional middleware logic here
  return NextResponse.next()
})

export const config = {
  matcher: ['/dashboard/:path*', '/integrations/:path*', '/settings/:path*'],
}
