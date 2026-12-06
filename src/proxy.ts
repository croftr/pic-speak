import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isProtectedRoute = createRouteMatcher(["/my-boards(.*)", "/admin(.*)"]);
const isPublicRoute = createRouteMatcher([
    "/",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
    "/delete-account",
    "/use-cases(.*)",
    "/public-boards(.*)",
    "/board(.*)",
    "/sitemap.xml",
    "/robots.txt",
]);

export default clerkMiddleware(async (auth, req) => {
    if (isPublicRoute(req)) {
        // Clerk injects X-Robots-Tag: noindex on every response it touches.
        // Strip it so public pages remain crawlable.
        const response = NextResponse.next();
        response.headers.delete('X-Robots-Tag');
        return response;
    }
    if (isProtectedRoute(req)) await auth.protect();
});

export const config = {
    matcher: [
        // Skip Next.js internals, static files, .well-known (Android Digital Asset Links), sitemap, and robots.txt
        '/((?!_next|\\.well-known|sitemap\\.xml|robots\\.txt|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
        // Always run for API routes
        '/(api|trpc)(.*)',
    ],
};
