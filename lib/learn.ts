import fs from "fs";
import path from "path";

export type LearnArticleMeta = {
  slug: string;
  title: string;
  description: string;
  category: string;
  date: string;
  readTime: string;
};

export type LearnArticle = LearnArticleMeta & {
  content: string;
};

const LEARN_DIR = path.join(process.cwd(), "data", "learn");

function parseFrontmatter(raw: string): { data: Record<string, string>; content: string } {
  const match = raw.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (!match) return { data: {}, content: raw.trim() };

  const data: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    data[key] = value;
  }

  return { data, content: raw.slice(match[0].length).trim() };
}

function toArticle(slug: string, raw: string): LearnArticle {
  const { data, content } = parseFrontmatter(raw);
  return {
    slug,
    title: data.title ?? slug,
    description: data.description ?? "",
    category: data.category ?? "General",
    date: data.date ?? "",
    readTime: data.readTime ?? "",
    content,
  };
}

export function getAllLearnSlugs(): string[] {
  if (!fs.existsSync(LEARN_DIR)) return [];
  return fs
    .readdirSync(LEARN_DIR)
    .filter((file) => file.endsWith(".md"))
    .map((file) => file.replace(/\.md$/, ""));
}

export function getAllLearnArticles(): LearnArticleMeta[] {
  return getAllLearnSlugs()
    .map((slug) => {
      const raw = fs.readFileSync(path.join(LEARN_DIR, `${slug}.md`), "utf8");
      const { content, ...meta } = toArticle(slug, raw);
      void content;
      return meta;
    })
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title)));
}

export function getLearnArticleBySlug(slug: string): LearnArticle | null {
  const fullPath = path.join(LEARN_DIR, `${slug}.md`);
  if (!fs.existsSync(fullPath)) return null;
  const raw = fs.readFileSync(fullPath, "utf8");
  return toArticle(slug, raw);
}

export function getLearnCategories(articles: LearnArticleMeta[]): string[] {
  return Array.from(new Set(articles.map((a) => a.category)));
}
