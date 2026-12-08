import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import "./auth.css";
import "./globals.css";
import "./menu.css";

export const metadata: Metadata = { title: "Overview | mise.", description: "Restaurant operations at a glance." };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body><ThemeProvider>{children}</ThemeProvider></body></html>;
}
