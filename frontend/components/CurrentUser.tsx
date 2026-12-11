"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import NavLink from "@/components/NavLink";
import { API_URL } from "@/types/lesson";
import type { Me } from "@/types/admin";

/** Adds the Admin link to the main nav for users the API reports as admins. */
export default function CurrentUser() {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  // The profile is stored with the user it belongs to, so switching accounts
  // never shows the previous user's Admin link.
  const [me, setMe] = useState<{ userId: string; data: Me } | null>(null);
  const [error, setError] = useState<{ userId: string; message: string } | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) {
      return;
    }

    const controller = new AbortController();

    const fetchMe = async () => {
      try {
        const token = await getToken();
        if (!token) {
          throw new Error("No session token available.");
        }

        const response = await fetch(`${API_URL}/me`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Could not load profile (HTTP ${response.status}).`);
        }

        const data: Me = await response.json();
        setMe({ userId, data });
        setError(null);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }

        setError({
          userId,
          message:
            error instanceof Error
              ? error.message
              : "Something went wrong while loading your profile.",
        });
      }
    };

    fetchMe();

    return () => controller.abort();
  }, [isLoaded, isSignedIn, userId, getToken]);

  if (!isLoaded || !isSignedIn) {
    return null;
  }

  if (error?.userId === userId) {
    return (
      <span
        role="status"
        title={error.message}
        className="ml-2 hidden text-xs text-foul sm:inline"
      >
        Profile unavailable
      </span>
    );
  }

  if (me?.userId !== userId || !me.data.is_admin) {
    return null;
  }

  return (
    <NavLink href="/admin" sectionPrefixes={["/admin"]}>
      Admin
    </NavLink>
  );
}
