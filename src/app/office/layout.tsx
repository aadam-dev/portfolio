import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Back office",
  robots: { index: false, follow: false },
  // the Office installs as its own app, apart from the public site
  manifest: "/office.webmanifest",
  appleWebApp: { capable: true, title: "Office", statusBarStyle: "default" },
  icons: { icon: "/office-app/icon-192.png", apple: "/office-app/apple-180.png" },
  other: { "apple-mobile-web-app-capable": "yes" },
};

export default function OfficeLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen">{children}</div>;
}
