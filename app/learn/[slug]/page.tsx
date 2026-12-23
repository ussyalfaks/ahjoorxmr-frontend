import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import Navbar from "@/components/layout/Navbar/Navbar";
import Footer from "@/components/layout/Footer/Footer";
import { getAllLearnSlugs, getLearnArticleBySlug } from "@/lib/learn";
import { ArrowLeft, Clock, CalendarDays } from "lucide-react";

type Props = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return getAllLearnSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = getLearnArticleBySlug(slug);
  if (!article) return { title: "Article not found | Ahjoor" };

  return {
    title: `${article.title} | Ahjoor Learn`,
    description: article.description,
    openGraph: {
      title: article.title,
      description: article.description,
      type: "article",
      publishedTime: article.date || undefined,
    },
  };
}

function renderInline(text: string) {
  // Minimal inline rendering: **bold**
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i} className="font-semibold text-[var(--text)]">{part.slice(2, -2)}</strong>;
    }
    return <span key={i}>{part}</span>;
  });
}

function MarkdownContent({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i].trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h3 key={key++} className="mt-8 text-lg font-semibold text-[var(--text)]">
          {renderInline(trimmed.slice(4))}
        </h3>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h2 key={key++} className="mt-10 font-[family-name:var(--font-sora)] text-2xl font-bold tracking-tight text-[var(--text)]">
          {renderInline(trimmed.slice(3))}
        </h2>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith("# ")) {
      blocks.push(
        <h1 key={key++} className="mt-10 font-[family-name:var(--font-sora)] text-3xl font-bold tracking-tight text-[var(--text)]">
          {renderInline(trimmed.slice(2))}
        </h1>
      );
      i++;
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={key++} className="mt-4 list-disc space-y-2 pl-6 text-[15px] leading-7 text-[var(--muted)]">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={key++} className="mt-4 list-decimal space-y-2 pl-6 text-[15px] leading-7 text-[var(--muted)]">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // paragraph: collect consecutive plain lines
    const paraLines: string[] = [];
    while (i < lines.length) {
      const t = lines[i].trim();
      if (!t) break;
      if (t.startsWith("#") || /^[-*]\s+/.test(t) || /^\d+\.\s+/.test(t)) break;
      paraLines.push(t);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push(
        <p key={key++} className="mt-4 text-[15px] leading-7 text-[var(--muted)]">
          {renderInline(paraLines.join(" "))}
        </p>
      );
    }
  }

  return <div>{blocks}</div>;
}

export default async function LearnArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = getLearnArticleBySlug(slug);
  if (!article) notFound();

  return (
    <>
      <header>
        <Navbar />
      </header>
      <main className="min-h-screen bg-[var(--bg)] px-4 pb-16 pt-24 sm:px-6">
        <article className="mx-auto max-w-3xl">
          <Link
            href="/learn"
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--muted)] transition-colors hover:text-[var(--text)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Learn
          </Link>

          <div className="mt-6">
            <span className="inline-flex items-center rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
              {article.category}
            </span>
            <h1 className="mt-4 font-[family-name:var(--font-sora)] text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
              {article.title}
            </h1>
            <p className="mt-4 text-base leading-7 text-[var(--muted)]">{article.description}</p>
            <div className="mt-5 flex flex-wrap items-center gap-4 text-sm text-[var(--muted)]">
              {article.date && (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                  {new Date(article.date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                </span>
              )}
              {article.readTime && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  {article.readTime}
                </span>
              )}
            </div>
          </div>

          <div className="mt-8 border-t border-[var(--border)] pt-2">
            <MarkdownContent content={article.content} />
          </div>

          <div className="mt-12 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-6">
            <h2 className="font-[family-name:var(--font-sora)] text-lg font-semibold text-[var(--text)]">
              Ready to save with your community?
            </h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Ahjoor helps you run transparent savings circles with clear rules and on-chain records.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex items-center rounded-lg bg-[#6c5ce7] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#8b7cf8]"
            >
              Explore Ahjoor
            </Link>
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
