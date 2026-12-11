"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// Aceternity UI "Card Hover Effect": a lit patch slides between cards as the
// pointer (or keyboard focus) moves across the grid. Adapted to take any card
// content and to navigate with next/link.
interface HoverEffectProps<T> {
  items: T[];
  getKey: (item: T) => string | number;
  getHref: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  className?: string;
}

export function HoverEffect<T>({
  items,
  getKey,
  getHref,
  renderItem,
  className,
}: HoverEffectProps<T>) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const layoutId = useId();

  return (
    <ul className={cn("-mx-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {items.map((item, index) => (
        <li key={getKey(item)} className="relative">
          <Link
            href={getHref(item)}
            className="group relative block h-full rounded-xl p-2 focus-visible:outline-offset-0"
            onMouseEnter={() => setHoveredIndex(index)}
            onMouseLeave={() => setHoveredIndex(null)}
            onFocus={() => setHoveredIndex(index)}
            onBlur={() => setHoveredIndex(null)}
          >
            <AnimatePresence>
              {hoveredIndex === index && (
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-0 block rounded-xl bg-flood/[0.07] ring-1 ring-flood/25"
                  layoutId={layoutId}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { duration: 0.15 } }}
                  exit={{ opacity: 0, transition: { duration: 0.15, delay: 0.15 } }}
                />
              )}
            </AnimatePresence>
            {renderItem(item)}
          </Link>
        </li>
      ))}
    </ul>
  );
}
