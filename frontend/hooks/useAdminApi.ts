"use client";

import { useAuth } from "@clerk/nextjs";
import { useCallback } from "react";
import { API_URL } from "@/types/lesson";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ValidationIssue {
  loc?: (string | number)[];
  msg?: string;
}

// FastAPI sends `detail` as a string, or as a list of issues for a 422.
function describeError(status: number, body: unknown): string {
  const detail =
    body && typeof body === "object" && "detail" in body
      ? (body as { detail: unknown }).detail
      : null;

  if (typeof detail === "string") {
    return detail;
  }
  if (Array.isArray(detail)) {
    return detail
      .map((issue: ValidationIssue) => {
        const field = issue.loc?.filter((part) => part !== "body").join(".");
        return field ? `${field}: ${issue.msg}` : issue.msg;
      })
      .join("; ");
  }
  if (status === 401) return "Your session expired. Sign in again.";
  if (status === 403) return "You don’t have admin access.";
  return `Request failed (HTTP ${status}).`;
}

/** Authenticated JSON requests to the learning API. */
export default function useAdminApi() {
  const { getToken } = useAuth();

  return useCallback(
    async <T>(path: string, init: RequestInit = {}): Promise<T> => {
      const token = await getToken();
      if (!token) {
        throw new ApiError("You’re signed out. Sign in again.", 401);
      }

      const headers = new Headers(init.headers);
      headers.set("Authorization", `Bearer ${token}`);
      if (init.body !== undefined) {
        headers.set("Content-Type", "application/json");
      }

      const response = await fetch(`${API_URL}${path}`, { ...init, headers });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new ApiError(describeError(response.status, body), response.status);
      }

      return (response.status === 204 ? undefined : await response.json()) as T;
    },
    [getToken],
  );
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}
