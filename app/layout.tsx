import type { Metadata } from "next";
import { LegacyLinks } from "@/components/legacy-links";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Да! Еда", template: "%s | Да! Еда" },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <LegacyLinks />
        <SiteHeader />
        {children}
        <footer className="mt-auto border-t bg-card">
          <div className="page-width flex flex-wrap items-center justify-between gap-3 py-5 text-sm text-muted-foreground">
            <span>Да! Еда · Алматы</span>
            <a className="hover:text-primary hover:underline" href="tel:+77085293662">+7 708 529 36 62</a>
          </div>
        </footer>
      </body>
    </html>
  );
}
