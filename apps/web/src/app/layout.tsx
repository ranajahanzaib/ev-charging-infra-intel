import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "ChargeAtlas | Infrastructure intelligence",
  description:
    "Evidence-led analysis of public EV fast charging infrastructure.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
