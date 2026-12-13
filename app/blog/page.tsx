import Link from "next/link";
import { getAllPosts } from "@/lib/posts";

export default function BlogPage() {
  const posts = getAllPosts();

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <header className="border-b border-neutral-800 pb-8">
        <h1 className="text-3xl font-bold tracking-tight text-white">Blog</h1>
        <p className="mt-2 text-sm text-neutral-400">
          技術検証・個人開発・インフラ構築のメモ
        </p>
      </header>

      <div className="divide-y divide-neutral-800">
        {posts.map((post) => (
          <article key={post.slug} className="py-8">
            <Link href={`/blog/${post.slug}`} className="group block">
              <time dateTime={post.date} className="font-mono text-xs text-neutral-400">
                {post.date}
              </time>
              <h2 className="mt-2 text-xl font-bold text-white transition group-hover:text-neutral-400">
                {post.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-neutral-300">
                {post.summary}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded border border-neutral-800 bg-neutral-900 px-2 py-0.5 font-mono text-xs text-neutral-300"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </Link>
          </article>
        ))}
      </div>
    </main>
  );
}