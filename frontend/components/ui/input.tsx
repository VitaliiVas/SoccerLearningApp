"use client";

import { motion, useMotionTemplate, useMotionValue } from "motion/react";
import { forwardRef, useState, type ComponentPropsWithoutRef, type MouseEvent } from "react";
import { cn } from "@/lib/utils";

// Aceternity UI "Input" (from its signup form): a floodlight glow follows the
// pointer around the field's edge. Adapted to the Floodlit palette, with a
// matching Textarea.
const fieldClass =
  "block w-full rounded-md border border-line bg-night px-3 py-2.5 text-[0.9375rem] text-chalk shadow-[inset_0_1px_0_rgb(0_0_0/0.25)] transition placeholder:text-chalk-muted/70 focus:border-flood/60 focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-flood/30 disabled:cursor-not-allowed disabled:opacity-50";

function useGlow() {
  const [visible, setVisible] = useState(false);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const background = useMotionTemplate`radial-gradient(${visible ? "110px" : "0px"} circle at ${mouseX}px ${mouseY}px, rgb(244 211 94 / 0.55), transparent 80%)`;

  return {
    style: { background },
    onMouseMove(event: MouseEvent<HTMLDivElement>) {
      const { left, top } = event.currentTarget.getBoundingClientRect();
      mouseX.set(event.clientX - left);
      mouseY.set(event.clientY - top);
    },
    onMouseEnter: () => setVisible(true),
    onMouseLeave: () => setVisible(false),
  };
}

export const Input = forwardRef<HTMLInputElement, ComponentPropsWithoutRef<"input">>(
  function Input({ className, ...props }, ref) {
    const glow = useGlow();
    return (
      <motion.div {...glow} className="mt-1.5 rounded-lg p-[1.5px]">
        <input ref={ref} className={cn(fieldClass, className)} {...props} />
      </motion.div>
    );
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, ComponentPropsWithoutRef<"textarea">>(
  function Textarea({ className, ...props }, ref) {
    const glow = useGlow();
    return (
      <motion.div {...glow} className="mt-1.5 rounded-lg p-[1.5px]">
        <textarea ref={ref} className={cn(fieldClass, "leading-6", className)} {...props} />
      </motion.div>
    );
  },
);
