import Link from "next/link";

const navItems = [
  { name: "About", href: "/#about" },
  { name: "Projects", href: "/#projects" },
  { name: "Blog", href: "/blog" },
];

export function Header() {
    return (
        <header className="sticky top-0 z-50 w-full border-b border-slate-800/80 bg-slate-950/75 backdrop-blur-md">
            <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
            {/* 左側：サイト名・ロゴ */}
            <Link
                href="/"
                className="font-mono text-lg font-bold tracking-tight text-slate-100 hover:text-cyan-400 transition-colors"
            >
                lqec87<span className="text-cyan-400">.dev</span>
            </Link>

            {/* 右側：ナビゲーションリンク */}
            <nav className="flex items-center gap-6 text-sm font-medium text-slate-300">
                {navItems.map((item) => (
                <Link
                    key={item.href}
                    href={item.href}
                    className="hover:text-white transition-colors"
                >
                    {item.name}
                </Link>
                ))}

                {/* 外部リンク（GitHubなど） */}
                <a
                href="https://github.com/LQEC87"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 hover:bg-slate-800 transition"
                >
                GitHub
                </a>
            </nav>
            </div>
        </header>
    )
}