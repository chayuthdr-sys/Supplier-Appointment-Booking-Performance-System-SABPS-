import { NextResponse } from 'next/server';

export function middleware(request) {
    const { pathname } = request.nextUrl;
    console.log(`Middleware hit: ${request.method} ${pathname}`);
    const token = request.cookies.get('token')?.value;
    console.log(`Token present: ${!!token}`);


    // Protect Admin Routes
    if (pathname.startsWith('/admin')) {
        if (!token) {
            return NextResponse.redirect(new URL('/login', request.url));
        }
        // Note: In a real app, verify token signature here.
        // For now, we trust the cookie existence or client-side check will handle role specifics.
        // Ideally, we decode the JWT here to check the role.
    }

    // Protect Supplier Routes
    if (pathname.startsWith('/supplier')) {
        if (!token) {
            return NextResponse.redirect(new URL('/login', request.url));
        }
    }

    return NextResponse.next();
}

export const config = {
    matcher: ['/admin/:path*', '/supplier/:path*'],
};
