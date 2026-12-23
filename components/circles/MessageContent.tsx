"use client";

import { sanitizeCircleRules } from "@/lib/circleRules";

function safeHref(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^mailto:/i.test(trimmed)) return trimmed;
  return null;
}

function renderInline(text: string, keyPrefix: string) {
  // Links: [label](url) and bare https URLs
  const parts: Array<string | { label: string; href: string }> = [];
  const linkRe = /\[([^\]]+)\]\(([^)]+)\)|((https?:\/\/|www\.)[^\s<]+)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = linkRe.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1] && m[2]) {
      const href = safeHref(m[2]);
      if (href) parts.push({ label: m[1], href });
      else parts.push(m[0]);
    } else if (m[3]) {
      const raw = m[3];
      const href = safeHref(raw.startsWith("www.") ? `https://${raw}` : raw);
      if (href) parts.push({ label: raw, href });
      else parts.push(raw);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));

  const out: React.ReactNode[] = [];
  parts.forEach((part, i) => {
    if (typeof part !== "string") {
      out.push(
        <a key={`${keyPrefix}-l-${i}`} href={part.href} target="_blank" rel="noopener noreferrer nofollow" className="text-[#4B6B76] underline underline-offset-2 break-all">
          {part.label}
        </a>
      );
      return;
    }
    // inline code, bold, italic
    const tokens = part.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|_[^_]+_)/g);
    tokens.forEach((tok, j) => {
      const k = `${keyPrefix}-${i}-${j}`;
      if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
        out.push(<code key={k} className="rounded bg-[var(--ov-0a)] px-1 py-0.5 font-mono text-[0.9em]">{tok.slice(1, -1)}</code>);
      } else if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
        out.push(<strong key={k}>{tok.slice(2, -2)}</strong>);
      } else if (((tok.startsWith("*") && tok.endsWith("*")) || (tok.startsWith("_") && tok.endsWith("_"))) && tok.length > 2) {
        out.push(<em key={k}>{tok.slice(1, -1)}</em>);
      } else if (tok) {
        out.push(<span key={k}>{tok}</span>);
      }
    });
  });
  return out;
}

export function extractFirstUrl(text: string): string | null {
  const sanitized = sanitizeCircleRules(text);
  const m = sanitized.match(/\[[^\]]+\]\((https?:\/\/[^)]+)\)|(https?:\/\/[^\s<]+)/i);
  const url = (m?.[1] || m?.[2] || "").trim();
  if (!url) return null;
  return safeHref(url);
}

export function LinkPreviewCard({ url }: { url: string }) {
  let domain = url;
  try {
    domain = new URL(url).hostname;
  } catch {
    // keep raw
  }
  const title = domain;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="mt-2 block rounded-xl border border-[var(--ov-0f)] bg-[var(--ov-05)] p-3 hover:bg-[var(--ov-0a)] transition-colors"
    >
      <p className="text-xs font-semibold text-[var(--text)] truncate">{title}</p>
      <p className="mt-0.5 text-[11px] text-[var(--muted)] truncate">{url}</p>
      <p className="mt-1 text-[10px] uppercase tracking-wide text-[var(--faint)]">{domain}</p>
    </a>
  );
}

export default function MessageContent({ body }: { body: string }) {
  const safe = sanitizeCircleRules(body);
  const lines = safe.split("\n");
  const blocks: React.ReactNode[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;

  const flushList = (key: string) => {
    if (!list) return;
    if (list.type === "ul") {
      blocks.push(
        <ul key={key} className="my-1 ml-5 list-disc space-y-0.5">
          {list.items.map((item, i) => <li key={i}>{renderInline(item, `${key}-${i}`)}</li>)}
        </ul>
      );
    } else {
      blocks.push(
        <ol key={key} className="my-1 ml-5 list-decimal space-y-0.5">
          {list.items.map((item, i) => <li key={i}>{renderInline(item, `${key}-${i}`)}</li>)}
        </ol>
      );
    }
    list = null;
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    const ul = trimmed.match(/^[-*]\s+(.*)/);
    const ol = trimmed.match(/^\d+\.\s+(.*)/);
    if (ul) {
      if (!list || list.type !== "ul") { flushList(`list-${index}`); list = { type: "ul", items: [] }; }
      list.items.push(ul[1]);
      return;
    }
    if (ol) {
      if (!list || list.type !== "ol") { flushList(`list-${index}`); list = { type: "ol", items: [] }; }
      list.items.push(ol[1]);
      return;
    }
    flushList(`list-${index}`);
    if (!trimmed) {
      blocks.push(<div key={`br-${index}`} className="h-1" aria-hidden="true" />);
      return;
    }
    blocks.push(<p key={`p-${index}`} className="whitespace-pre-wrap break-words">{renderInline(line, `p-${index}`)}</p>);
  });
  flushList("list-end");

  const firstUrl = extractFirstUrl(body);

  return (
    <div className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
      {blocks}
      {firstUrl && <LinkPreviewCard url={firstUrl} />}
    </div>
  );
}
