import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  // Check if environment variables are available
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  // If env vars are missing, skip authentication and just continue
  if (!supabaseUrl || !supabaseAnonKey) {
    console.warn('[v0] Missing Supabase configuration - skipping authentication')
    return NextResponse.next({
      request: {
        headers: request.headers,
      },
    })
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  try {
    const supabase = createServerClient(
      supabaseUrl,
      supabaseAnonKey,
      {
        cookies: {
          getAll() {
            return request.cookies.getSetCookie()
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options)
            )
          },
        },
      }
    )

    const {
      data: { user },
    } = await supabase.auth.getUser()

    // Protect dashboard routes
    if (request.nextUrl.pathname.startsWith('/dashboard')) {
      if (!user) {
        return NextResponse.redirect(new URL('/auth', request.url))
      }
    }

    // Redirect authenticated users away from auth page
    if (request.nextUrl.pathname === '/auth' && user) {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }

    // Redirect root to dashboard or auth based on auth status
    if (request.nextUrl.pathname === '/') {
      if (user) {
        return NextResponse.redirect(new URL('/dashboard', request.url))
      } else {
        return NextResponse.redirect(new URL('/auth', request.url))
      }
    }

    return response
  } catch (error) {
    console.error('[v0] Middleware error:', error)
    // Continue with request if there's an error
    return response
  }
}

export const config = {
  matcher: ['/', '/auth', '/dashboard/:path*'],
}
