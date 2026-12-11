"use client";

import { SignInButton, SignUpButton, UserButton, useAuth } from "@clerk/nextjs";
import { primaryButton } from "@/components/ui/classes";
import { cn } from "@/lib/utils";

/**
 * The header's account corner. It reads the browser's Clerk session, like the
 * rest of the page, so a signed-in visitor never sees Sign in / Sign up here
 * while the page below treats them as signed in.
 */
export default function AccountControls() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return <div aria-hidden="true" className="h-9 w-20" />;
  }

  if (isSignedIn) {
    return <UserButton />;
  }

  return (
    <>
      <SignInButton>
        <button
          type="button"
          className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-chalk-muted transition hover:text-chalk sm:inline-flex"
        >
          Sign in
        </button>
      </SignInButton>
      <SignUpButton>
        <button type="button" className={cn(primaryButton, "px-4 py-2")}>
          Sign up
        </button>
      </SignUpButton>
    </>
  );
}
