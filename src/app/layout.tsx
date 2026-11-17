import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Video Publisher | Human-Review Workflow",
  description:
    "Generate AI video scripts, voiceovers, and scenes, then review and publish to YouTube, Instagram, and Facebook with mandatory human approval.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}