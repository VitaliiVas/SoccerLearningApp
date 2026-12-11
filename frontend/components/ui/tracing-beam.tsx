"use client";

import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// Aceternity UI "Tracing Beam": a chalk line beside the lesson text that
// lights up as you read down the page. Adapted to the Floodlit palette, to
// re-measure when the content changes size, and to stay out of the way on
// small screens and for reduced motion.
export function TracingBeam({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [svgHeight, setSvgHeight] = useState(0);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const observer = new ResizeObserver(([entry]) => {
      setSvgHeight(Math.round(entry.contentRect.height));
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  const y1 = useSpring(useTransform(scrollYProgress, [0, 0.8], [50, svgHeight]), {
    stiffness: 500,
    damping: 90,
  });
  const y2 = useSpring(useTransform(scrollYProgress, [0, 1], [50, svgHeight - 200]), {
    stiffness: 500,
    damping: 90,
  });

  return (
    <div ref={ref} className={cn("relative w-full", className)}>
      <div aria-hidden="true" className="absolute top-1 -left-14 hidden md:block">
        <div className="ml-[27px] flex size-4 items-center justify-center rounded-full border border-chalk/40">
          <div className="size-2 rounded-full bg-turf" />
        </div>
        {svgHeight > 0 && (
          <svg
            viewBox={`0 0 20 ${svgHeight}`}
            width="20"
            height={svgHeight}
            className="ml-4 block"
          >
            <path
              d={`M 1 0V -36 l 18 24 V ${svgHeight * 0.8} l -18 24V ${svgHeight}`}
              fill="none"
              stroke="#eef3ea"
              strokeOpacity="0.16"
              strokeWidth="1.5"
            />
            <path
              d={`M 1 0V -36 l 18 24 V ${svgHeight * 0.8} l -18 24V ${svgHeight}`}
              fill="none"
              stroke="url(#chalk-beam)"
              strokeWidth="2"
              className="motion-reduce:hidden"
            />
            <defs>
              <motion.linearGradient
                id="chalk-beam"
                gradientUnits="userSpaceOnUse"
                x1="0"
                x2="0"
                y1={y1}
                y2={y2}
              >
                <stop stopColor="#2fa866" stopOpacity="0" />
                <stop stopColor="#2fa866" />
                <stop offset="0.4" stopColor="#eef3ea" />
                <stop offset="1" stopColor="#f4d35e" stopOpacity="0" />
              </motion.linearGradient>
            </defs>
          </svg>
        )}
      </div>
      <div ref={contentRef}>{children}</div>
    </div>
  );
}
