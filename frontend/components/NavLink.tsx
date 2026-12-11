"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface NavLinkProps {
  href: string;
  children: ReactNode;
  /** Other path prefixes that belong to this link's section, such as "/lessons". */
  sectionPrefixes?: string[];
}

function NavLinkView({ href, children, active }: { href: string; children: ReactNode; active: boolean }) {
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

function ActiveNavLink({ href, children, sectionPrefixes = [] }: NavLinkProps) {
  const pathname = usePathname();
  const active =
    pathname === href || sectionPrefixes.some((prefix) => pathname.startsWith(prefix));

  return (
    <NavLinkView href={href} active={active}>
      {children}
    </NavLinkView>
  );
}

/**
 * A main-nav link that underlines itself on its own section. With Cache
 * Components, the pathname is unknown while prerendering dynamic routes such
 * as /lessons/[lessonId], so the link first renders without the underline.
 */
export default function NavLink(props: NavLinkProps) {
  return (
    <Suspense
      fallback={
        <NavLinkView href={props.href} active={false}>
          {props.children}
        </NavLinkView>
      }
    >
      <ActiveNavLink {...props} />
    </Suspense>
  );
}
