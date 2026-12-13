import Link from "next/link";

export function Footer() {
  return (
    <footer className="w-full border-t border-slate-800/80 bg-slate-950/50">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-400 sm:flex-row sm:px-6">
        {/* 左側：コピーライト・使用技術 */}
        <div className="flex flex-col items-center gap-1 sm:items-start">
          <p className="font-mono text-xs text-slate-300">
            © {new Date().getFullYear()} lqec87
          </p>
          <p className="text-xs text-slate-500">
            Built with Next.js &amp; Tailwind CSS
          </p>
        </div>

        {/* 右側：SNS・その他リンク */}
        <div className="flex items-center gap-6 text-xs font-medium">
          <a
            href="https://github.com/LQEC87"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-slate-200 transition-colors"
          >
            GitHub
          </a>
          <Link
            href="/sitemap.xml"
            className="hover:text-slate-200 transition-colors"
          >
            Sitemap
          </Link>
        </div>
      </div>
    </footer>
  );
}