import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { Suspense } from "react";
import CurrentUser from "@/components/CurrentUser";
import NavLink from "@/components/NavLink";
import Wordmark from "@/components/Wordmark";
import { primaryButton } from "@/components/ui/classes";
import { cn } from "@/lib/utils";

function AccountControls() {
  return (
    <>
      <Show when="signed-out">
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
      </Show>
      <Show when="signed-in">
        <UserButton />
      </Show>
    </>
  );
}

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-night/95">
      <div className="mx-auto flex h-16 max-w-[75rem] items-center gap-2 px-5 sm:gap-4 sm:px-8">
        <Wordmark />
        <nav aria-label="Main" className="ml-1 flex items-center sm:ml-6">
          <NavLink href="/" sectionPrefixes={["/lessons"]}>
            Lessons
          </NavLink>
          <Suspense fallback={null}>
            <Show when="signed-in">
              <CurrentUser />
            </Show>
          </Suspense>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Suspense fallback={<div className="h-9 w-24" />}>
            <AccountControls />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
