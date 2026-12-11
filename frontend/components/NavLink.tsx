"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface NavLinkProps {
  href: string;
  children: ReactNode;
  /** Other path prefixes that belong to this link's section, such as "/lessons". */
  sectionPrefixes?: string[];
}

export default function NavLink({ href, children, sectionPrefixes = [] }: NavLinkProps) {
  const pathname = usePathname();
  const active =
    pathname === href || sectionPrefixes.some((prefix) => pathname.startsWith(prefix));

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative rounded-md px-3 py-2 text-sm font-semibold transition-colors",
        active ? "text-chalk" : "text-chalk-muted hover:text-chalk",
      )}
    >
      {children}
      {active && (
        <span
          aria-hidden="true"
          className="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-turf"
        />
      )}
    </Link>
  );
}
