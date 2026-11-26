import type { ReactNode } from "react";
import "./globals.css";

export const metadata = { title: "Triceps Social", description: "Three heads. One voice." };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
