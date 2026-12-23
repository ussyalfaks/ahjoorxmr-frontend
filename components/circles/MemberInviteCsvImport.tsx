"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CheckCircle2, Download, FileUp, Loader2, Send, X, XCircle } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { MAX_RECIPIENTS_PER_SEND, sendCircleInvites } from "@/lib/circleInvites";
import {
  MAX_MEMBER_INVITE_CSV_ROWS,
  downloadMemberInviteTemplate,
  markDuplicateRows,
  parseMemberInviteCsv,
  summarizeMemberInviteRows,
  type MemberInviteRow,
} from "@/lib/memberInviteCsv";
import { FederationError, resolveFederationAddress, shortenStellarAddress } from "@/lib/stellarFederation";

const MAX_FILE_BYTES = 512 * 1024;
const RESOLVE_CONCURRENCY = 4;

interface MemberInviteCsvImportProps {
  circleId: string;
  circleName: string;
}

/**
 * Lets an organizer bring an existing offline group across in one go: upload a
 * CSV of wallet / federation addresses, review per-row validation, then send
 * invites for the valid rows only.
 */
export default function MemberInviteCsvImport({ circleId, circleName }: MemberInviteCsvImportProps) {
  const { showToast } = useToast();
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<MemberInviteRow[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const summary = summarizeMemberInviteRows(rows);

  function updateRow(line: number, patch: Partial<MemberInviteRow>) {
    setRows((current) => markDuplicateRows(current.map((row) => (row.line === line ? { ...row, ...patch } : row))));
  }

  async function resolveRows(pending: MemberInviteRow[], signal: AbortSignal) {
    const queue = [...pending];
    const worker = async () => {
      for (let row = queue.shift(); row; row = queue.shift()) {
        if (signal.aborted) return;
        const address = row.federationAddress!;
        try {
          const record = await resolveFederationAddress(address, signal);
          if (signal.aborted) return;
          updateRow(row.line, { status: "valid", accountId: record.accountId, error: undefined });
        } catch (error) {
          if (signal.aborted) return;
          updateRow(row.line, {
            status: "invalid",
            error: error instanceof FederationError ? error.message : `Couldn't resolve ${address}`,
          });
        }
      }
    };
    await Promise.all(Array.from({ length: RESOLVE_CONCURRENCY }, worker));
  }

  function reset() {
    abortRef.current?.abort();
    abortRef.current = null;
    setRows([]);
    setFileName(null);
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleFile(file: File | undefined) {
    abortRef.current?.abort();
    setRows([]);
    setFileError(null);
    if (!file) return;
    setFileName(file.name);

    if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") {
      setFileError("Choose a .csv file.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileError("That file is too large. Split it into files under 512 KB.");
      return;
    }

    const parsed = parseMemberInviteCsv(await file.text());
    if (parsed.length === 0) {
      setFileError("No rows found. Use the template: one wallet or federation address per row, with an optional name.");
      return;
    }
    setRows(parsed);

    const pending = parsed.filter((row) => row.status === "resolving");
    if (pending.length > 0) {
      const controller = new AbortController();
      abortRef.current = controller;
      void resolveRows(pending, controller.signal);
    }
  }

  async function handleSend() {
    const validRows = rows.filter((row) => row.status === "valid" && row.accountId);
    if (validRows.length === 0) return;

    setSending(true);
    const sentAccounts = new Set<string>();
    const skipped = new Map<string, string>();
    try {
      // sendCircleInvites caps each call, so send in batches; it also enforces the hourly quota.
      for (let i = 0; i < validRows.length; i += MAX_RECIPIENTS_PER_SEND) {
        const batch = validRows.slice(i, i + MAX_RECIPIENTS_PER_SEND);
        const result = await sendCircleInvites(
          circleId,
          circleName,
          batch.map((row) => ({
            value: row.accountId!,
            channel: "stellar" as const,
            federationAddress: row.federationAddress,
            name: row.name || undefined,
          })),
          window.location.origin
        );
        result.sent.forEach((invite) => sentAccounts.add(invite.recipient));
        result.skipped.forEach((s) => skipped.set(s.recipient, s.reason));
      }
    } catch (error) {
      showToast({
        title: "Could not send invites",
        message: error instanceof Error ? error.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setSending(false);
    }

    if (sentAccounts.size > 0) {
      showToast({
        title: `Sent ${sentAccounts.size} invite${sentAccounts.size === 1 ? "" : "s"}`,
        message: `Imported members will get a link to join ${circleName}.`,
        variant: "success",
      });
    }
    if (skipped.size > 0) {
      showToast({
        title: `${skipped.size} invite${skipped.size === 1 ? " was" : "s were"} not sent`,
        message: "Those rows stay in the preview with the reason.",
        variant: "warning",
      });
    }

    // Drop rows that went out; keep the rest so the organizer can see what's left.
    setRows((current) =>
      current
        .filter((row) => !(row.accountId && sentAccounts.has(row.accountId)))
        .map((row) =>
          row.accountId && skipped.has(row.accountId)
            ? { ...row, status: "invalid" as const, error: skipped.get(row.accountId) }
            : row
        )
    );
  }

  return (
    <section className="bg-[var(--content)] p-6 rounded-2xl space-y-5" aria-labelledby={`${fileInputId}-heading`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={`${fileInputId}-heading`} className="text-lg font-bold font-sora text-[var(--text)]">
            Import Members from CSV
          </h2>
          <p className="text-xs text-[var(--muted)] mt-1 max-w-xl">
            Moving an existing group? Upload a CSV with a Stellar wallet address (G…) or federation address
            (name*domain.com) per row and an optional name. Up to {MAX_MEMBER_INVITE_CSV_ROWS} rows per file.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadMemberInviteTemplate}
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--ov-14)] px-3 py-2 text-sm text-[var(--text)] transition-colors hover:bg-[var(--ov-08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
        >
          <Download size={14} aria-hidden="true" />
          Download template
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor={fileInputId}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--ov-0a)] px-3 py-2 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--ov-14)] focus-within:ring-2 focus-within:ring-[#4B6B76]"
        >
          <FileUp size={14} aria-hidden="true" />
          {fileName ? "Choose another file" : "Upload CSV"}
          <input
            ref={fileInputRef}
            id={fileInputId}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            disabled={sending}
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
        </label>
        {fileName && (
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]">
            {fileName}
            <button
              type="button"
              onClick={reset}
              disabled={sending}
              className="rounded-full p-0.5 hover:bg-[var(--ov-14)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
              aria-label="Clear imported file"
            >
              <X size={12} aria-hidden="true" />
            </button>
          </span>
        )}
      </div>

      {fileError && (
        <p role="alert" className="text-xs text-[var(--status-missed)]">
          {fileError}
        </p>
      )}

      {rows.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs text-[var(--muted)]" role="status" aria-live="polite">
            {summary.total} row{summary.total === 1 ? "" : "s"} · {summary.valid} ready · {summary.invalid} with errors
            {summary.resolving > 0 ? ` · resolving ${summary.resolving} federation address${summary.resolving === 1 ? "" : "es"}…` : ""}
          </p>

          <div className="max-h-80 overflow-auto rounded-xl border border-[var(--ov-14)]">
            <table className="w-full text-sm">
              <caption className="sr-only">Invite import preview</caption>
              <thead className="sticky top-0 bg-[var(--content)] text-left text-xs uppercase text-[var(--muted)]">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Line</th>
                  <th scope="col" className="px-3 py-2 font-medium">Name</th>
                  <th scope="col" className="px-3 py-2 font-medium">Address</th>
                  <th scope="col" className="px-3 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ov-0f)]">
                {rows.map((row) => (
                  <tr key={row.line} className={row.status === "invalid" ? "bg-[var(--status-missed-bg)]" : undefined}>
                    <td className="px-3 py-2 tabular-nums text-[var(--muted)]">{row.line}</td>
                    <td className="px-3 py-2 text-[var(--text)]">{row.name || <span className="text-[var(--muted)]">—</span>}</td>
                    <td className="px-3 py-2">
                      <span className="block break-all font-mono text-xs text-[var(--text)]">
                        {row.input || <span className="text-[var(--muted)]">(empty)</span>}
                      </span>
                      {row.federationAddress && row.accountId && (
                        <span className="font-mono text-xs text-[var(--muted)]" title={row.accountId}>
                          → {shortenStellarAddress(row.accountId)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {row.status === "valid" && (
                        <span className="inline-flex items-center gap-1 text-[var(--status-paid)]">
                          <CheckCircle2 size={13} aria-hidden="true" /> Ready
                        </span>
                      )}
                      {row.status === "resolving" && (
                        <span className="inline-flex items-center gap-1 text-[var(--muted)]">
                          <Loader2 size={13} className="animate-spin" aria-hidden="true" /> Resolving…
                        </span>
                      )}
                      {row.status === "invalid" && (
                        <span className="inline-flex items-start gap-1 text-[var(--status-missed)]">
                          <XCircle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                          <span>{row.error}</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[var(--muted)]">
              Only rows marked Ready are invited. Rows with errors are skipped.
            </p>
            <button
              type="button"
              onClick={handleSend}
              disabled={sending || summary.valid === 0 || summary.resolving > 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#4B6B76] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#3D5A64] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
            >
              {sending ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Send size={14} aria-hidden="true" />}
              {sending ? "Sending…" : `Send ${summary.valid} invite${summary.valid === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
