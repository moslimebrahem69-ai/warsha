import type { Metadata, Viewport } from "next";
import { Almarai, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Shell from "@/components/Shell";

const body = Almarai({ subsets: ["arabic"], weight: ["300", "400", "700", "800"], variable: "--font-body", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "ورشة | منصة الفريق",
  description: "مساحة عمل خاصة لفريق مشروع التخرج: مهام، شات، ملفات، ومساعد ذكي.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "ورشة", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#B4582B", width: "device-width", initialScale: 1, viewportFit: "cover" };

const THEME = `try{var t=JSON.parse(localStorage.getItem("warsha-theme")||"null");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body className={`${body.variable} ${mono.variable}`}><Shell>{children}</Shell></body>
    </html>
  );
}
