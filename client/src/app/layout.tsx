import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LifeMetricsAI · Gym, Nutrition & Discipline OS",
  description:
    "Track daily workout splits, warm-ups, sets, protein & nutrients, streaks, and gamified discipline points.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-100">
        {children}
      </body>
    </html>
  );
}
