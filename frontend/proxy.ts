import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isAdminRoute = createRouteMatcher(["/admin(.*)"]);

// Admin pages need a signed-in user. Whether that user is an admin is decided
// by the API (ADMIN_CLERK_IDS), which rejects every admin request otherwise.
export default clerkMiddleware(
  async (auth, request) => {
    if (isAdminRoute(request)) {
      await auth.protect();
    }
  },
  {
    // Serve Clerk's Frontend API from /__clerk on the live site only, so local
    // dev keeps talking to the Development instance directly.
    frontendApiProxy: {
      enabled: (url) => url.hostname === "soccer-learning-app.vercel.app",
    },
  },
);

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|png|gif|svg|ico|woff2?|ttf|map)).*)",
    "/(api|trpc)(.*)",
    // Clerk's proxied scripts end in .js, which the first matcher skips.
    "/__clerk/(.*)",
  ],
};
