import type { Metadata } from "next";
import "./globals.css";
import { MobileMenu } from "@/components/mobile-menu";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://kinetic-psi-hazel.vercel.app"),
  applicationName: "KINETIC",
  appleWebApp: { capable: true, title: "KINETIC", statusBarStyle: "default" },
  openGraph: { type: "website", siteName: "KINETIC", title: "KINETIC — Move with purpose", description: "A connected fitness experience built around your goals, your routine, and your gym community." },
  twitter: { card: "summary", title: "KINETIC — Move with purpose", description: "A connected fitness experience built around your goals, your routine, and your gym community." },
  title: {
    default: "KINETIC — Move with purpose",
    template: "%s | KINETIC",
  },
  description:
    "A connected fitness experience built around your goals, your routine, and your gym community.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}<MobileMenu /></body>
    </html>
  );
}
