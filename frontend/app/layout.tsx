import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Hanken_Grotesk } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import MotionProvider from "@/components/MotionProvider";
import SiteHeader from "@/components/Navbar";
import "./globals.css";

const hanken = Hanken_Grotesk({
  variable: "--font-hanken",
  subsets: ["latin"],
});

// Scoreboard numerals for XP, counts and positions.
const bigShoulders = Big_Shoulders({
  variable: "--font-big-shoulders",
  subsets: ["latin"],
  weight: ["700", "800", "900"],
  // Next has no fallback metrics for this family; numerals fall back to Hanken.
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "PitchIQ",
  description: "Learn soccer one short lesson at a time: rules, positions and the moments of the game.",
};

export const viewport: Viewport = {
  themeColor: "#08170f",
  colorScheme: "dark",
};

// Clerk's sign-in and account screens, dressed for the night match.
const clerkAppearance = {
  variables: {
    colorPrimary: "#f4d35e",
    colorPrimaryForeground: "#13200f",
    colorBackground: "#10261c",
    colorForeground: "#eef3ea",
    colorMuted: "#163324",
    colorMutedForeground: "#9db2a5",
    colorNeutral: "#eef3ea",
    colorInput: "#08170f",
    colorInputForeground: "#eef3ea",
    colorBorder: "rgba(238, 243, 234, 0.16)",
    colorRing: "#f4d35e",
    colorDanger: "#f0806f",
    colorSuccess: "#2fa866",
    colorModalBackdrop: "rgba(4, 12, 7, 0.75)",
    fontFamily: "var(--font-hanken), system-ui, sans-serif",
    borderRadius: "0.5rem",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${hanken.variable} ${bigShoulders.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <ClerkProvider appearance={clerkAppearance}>
          <MotionProvider>
            <SiteHeader />
            {children}
          </MotionProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
