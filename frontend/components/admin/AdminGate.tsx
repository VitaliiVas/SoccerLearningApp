"use client";

import { SignInButton, useAuth } from "@clerk/nextjs";
import { IconArrowLeft } from "@tabler/icons-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { primaryButton, retryButton, textLink } from "@/components/ui/classes";
import useAdminApi, { errorMessage } from "@/hooks/useAdminApi";
import type { Me } from "@/types/admin";
import { cn } from "@/lib/utils";

type Check =
  | { identity: string; status: "admin" | "forbidden" }
  | { identity: string; status: "error"; message: string };

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex-1 px-5 pt-10 pb-20 sm:px-8 sm:pt-14">
      <div className="mx-auto max-w-3xl rounded-lg border border-line bg-pitch p-8">{children}</div>
    </main>
  );
}

/**
 * Shows admin pages only to users the API reports as admins. This is a UI
 * convenience: the API itself rejects every admin request from anyone else.
 */
export default function AdminGate({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const api = useAdminApi();
  const [check, setCheck] = useState<Check | null>(null);
  const [retry, setRetry] = useState(0);
  const identity = isSignedIn && userId ? `${userId}:${retry}` : null;

  useEffect(() => {
    if (!identity) return;
    let cancelled = false;

    api<Me>("/me")
      .then((me) => {
        if (!cancelled) {
          setCheck({ identity, status: me.is_admin ? "admin" : "forbidden" });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setCheck({
            identity,
            status: "error",
            message: errorMessage(error, "Could not check your access."),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [api, identity]);

  if (isLoaded && !isSignedIn) {
    return (
      <Panel>
        <h1 className="text-2xl font-bold">Admin</h1>
        <p className="mt-2 text-chalk-muted">Sign in with an admin account to continue.</p>
        <SignInButton>
          <button type="button" className={cn(primaryButton, "mt-6 px-6 py-3 text-base")}>
            Sign in
          </button>
        </SignInButton>
      </Panel>
    );
  }

  const current = check && check.identity === identity ? check : null;

  if (!current) {
    return (
      <Panel>
        <p role="status" className="text-chalk-muted">
          Checking your access…
        </p>
      </Panel>
    );
  }

  if (current.status === "error") {
    return (
      <Panel>
        <div role="alert" className="text-foul-soft">
          <h1 className="text-2xl font-bold text-foul">Couldn’t check your access</h1>
          <p className="mt-2">{current.message}</p>
          <button
            type="button"
            onClick={() => setRetry((count) => count + 1)}
            className={retryButton}
          >
            Try again
          </button>
        </div>
      </Panel>
    );
  }

  if (current.status === "forbidden") {
    return (
      <Panel>
        <h1 className="text-2xl font-bold">Admins only</h1>
        <p className="mt-2 text-chalk-muted">
          Your account doesn’t have permission to manage lessons and quizzes.
        </p>
        <Link href="/" className={cn(textLink, "mt-6")}>
          <IconArrowLeft aria-hidden="true" size={18} />
          Back to lessons
        </Link>
      </Panel>
    );
  }

  return <>{children}</>;
}
