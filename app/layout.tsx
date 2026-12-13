import type { Metadata } from "next";
import { Noto_Sans_JP, JetBrains_Mono, BIZ_UDPMincho } from "next/font/google";
import "./globals.css";
import "katex/dist/katex.min.css";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";

const notoSansJP = Noto_Sans_JP({
  subsets: ["latin"],
  variable: "--font-noto-sans-jp",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
})

const bizUDPMincho = BIZ_UDPMincho({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-biz-udpmincho",
  display: "swap",
})

export const metadata: Metadata = {
  title: "LQEC87 - Portfolio",
  description: "Portfolio website",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ja"
      className={`${notoSansJP.variable} ${jetbrainsMono.variable} ${bizUDPMincho.variable} h-full antialiased`}
    >
      <body className="min-h-screen flex flex-col bg-slate-950 font-sans text-slate-100 antialiased">
        <Header />
        <main className="flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
