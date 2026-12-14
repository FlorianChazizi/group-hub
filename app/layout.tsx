import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getUser } from "@/lib/auth";
import { BottomNav } from "@/components/BottomNav";
import { Toaster } from "@/components/toast";
import { ServiceWorker } from "@/components/Pwa";
import "./globals.css";

export const metadata: Metadata = {
  title: "Group Hub",
  description: "Test each other's Android apps, every day.",
  appleWebApp: { capable: true, title: "Group Hub", statusBarStyle: "default" },
};
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1115" },
  ],
};

// Reads the session cookie, so it lives inside <Suspense> (required with cacheComponents).
async function Chrome() {
  const user = await getUser();
  if (!user) return null;

  return (
    <>
      <header className="topbar">
        <Link href="/feed" className="brand">
          Group Hub
        </Link>
        <div className="topbar-right">
          {user.role === "ADMIN" && (
            <Link href="/admin" className="admin-link">
              Admin
            </Link>
          )}
          <Link href="/profile" className="avatar sm" aria-label="Your profile">
            {user.name.charAt(0).toUpperCase()}
          </Link>
        </div>
      </header>
      <BottomNav />
    </>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <Suspense fallback={null}>
          <Chrome />
        </Suspense>
        <main>
          <Suspense fallback={<div className="skeleton" />}>{children}</Suspense>
        </main>
        <Toaster />
        <ServiceWorker />
      </body>
    </html>
  );
}
