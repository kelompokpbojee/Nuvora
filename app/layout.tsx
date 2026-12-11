import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/Toast";
import { ErrorReporter } from "@/components/ErrorReporter";

export const metadata: Metadata = {
  title: {
    default: "NUVORA — Uangmu, Kendalimu",
    template: "%s · NUVORA",
  },
  description:
    "NUVORA membantu kamu memahami, mengendalikan, dan meningkatkan kondisi keuangan dengan mudah.",
  applicationName: "NUVORA",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#142B45",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <ToastProvider>
          <ErrorReporter />
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
