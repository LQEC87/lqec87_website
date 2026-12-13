import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllPosts, getPostBySlug } from "@/lib/posts";

type Props = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return getAllPosts().map((post) => ({ slug: post.slug }));
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) notFound();

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <Link
        href="/blog"
        className="font-mono text-sm text-neutral-400 transition hover:text-white"
      >
        ← Back to Blog
      </Link>

      <article className="mt-8">
        <header className="border-b border-neutral-800 pb-6">
          <time dateTime={post.date} className="font-mono text-sm text-neutral-400">
            {post.date}
          </time>
          <h1 className="mt-2 text-2xl font-bold leading-snug tracking-tight text-white sm:text-3xl">
            {post.title}
          </h1>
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
        </header>

        {/* Markdownから変換したHTMLを描画（prose-invertでダークテーマ対応） */}
        <div
          className="prose prose-invert mt-8 max-w-none prose-headings:text-white prose-a:text-neutral-200 prose-code:text-neutral-200 prose-pre:border prose-pre:border-neutral-800 prose-pre:bg-neutral-900"
          dangerouslySetInnerHTML={{ __html: post.contentHtml }}
        />
      </article>
    </main>
  );
}