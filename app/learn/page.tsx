import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar/Navbar";
import Footer from "@/components/layout/Footer/Footer";
import { getAllLearnArticles, getLearnCategories } from "@/lib/learn";
import { BookOpen, Clock, ArrowRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Learn | Ahjoor",
  description:
    "Learn how savings circles work, how payouts are handled, and how to stay safe while saving with your community on Ahjoor.",
};

export default function LearnPage() {
  const articles = getAllLearnArticles();
  const categories = getLearnCategories(articles);

  return (
    <>
      <header>
        <Navbar />
      </header>
      <main className="min-h-screen bg-[var(--bg)] px-4 pb-16 pt-24 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--primary)]">Learn</p>
            <h1 className="mt-3 font-[family-name:var(--font-sora)] text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
              Savings circles, made simple
            </h1>
            <p className="mt-4 text-base text-[var(--muted)]">
              New to rotating savings circles or to Stellar? These short guides explain the basics, how Ahjoor works,
              and how to stay safe.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-2" aria-label="Categories">
            <span className="rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-medium text-[var(--text)]">
              All
            </span>
            {categories.map((category) => (
              <span
                key={category}
                className="rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--muted)]"
              >
                {category}
              </span>
            ))}
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {articles.map((article) => (
              <Link
                key={article.slug}
                href={`/learn/${article.slug}`}
                className="group flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 transition-all hover:-translate-y-0.5 hover:border-[var(--primary)]/40 hover:shadow-sm"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                    {article.category}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--muted)]">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {article.readTime}
                  </span>
                </div>

                <div className="mt-5 flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary)]/10 text-[var(--primary)]">
                  <BookOpen className="h-5 w-5" aria-hidden="true" />
                </div>

                <h2 className="mt-4 font-[family-name:var(--font-sora)] text-xl font-semibold tracking-tight text-[var(--text)]">
                  {article.title}
                </h2>
                <p className="mt-3 flex-1 text-sm leading-6 text-[var(--muted)]">{article.description}</p>

                <span className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-[var(--primary)]">
                  Read article
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
