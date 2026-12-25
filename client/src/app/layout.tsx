import type { Metadata } from "next";
import { SmoothScroll } from "@/components/smooth-scroll";
import "./globals.css";

export const metadata: Metadata = {
  title: "LifeMetrics · Gym & Nutrition Tracker",
  description:
    "Track daily workout splits, warm-ups, actual sets & reps, and protein & macro nutrition.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans selection:bg-[#4d6b18]/20 selection:text-[#2b1d14]">
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
