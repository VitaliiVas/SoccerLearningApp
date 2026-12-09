"use client";

import { SignInButton, useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useState } from "react";
import useAdminApi, { errorMessage } from "@/hooks/useAdminApi";
import type { Me } from "@/types/admin";

type Check =
  | { identity: string; status: "admin" | "forbidden" }
  | { identity: string; status: "error"; message: string };

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex-1 bg-[#f5f7f2] px-5 py-12 text-slate-900 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        {children}
      </div>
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
        <p className="mt-2 text-slate-600">Sign in with an admin account to continue.</p>
        <SignInButton>
          <button
            type="button"
            className="mt-5 rounded-lg bg-emerald-700 px-5 py-3 font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
          >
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
        <p role="status" className="text-slate-600">
          Checking your access…
        </p>
      </Panel>
    );
  }

  if (current.status === "error") {
    return (
      <Panel>
        <div role="alert" className="text-red-800">
          <h1 className="text-2xl font-bold">Couldn’t check your access</h1>
          <p className="mt-2">{current.message}</p>
          <button
            type="button"
            onClick={() => setRetry((count) => count + 1)}
            className="mt-5 rounded-lg bg-red-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800"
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
        <p className="mt-2 text-slate-600">
          Your account doesn’t have permission to manage lessons and quizzes.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex font-semibold text-emerald-800 hover:text-emerald-950"
        >
          ← Back to lessons
        </Link>
      </Panel>
    );
  }

  return <>{children}</>;
}
