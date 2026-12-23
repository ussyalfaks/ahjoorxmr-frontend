/**
 * CSV import for organizer member invites: a wallet (G...) or federation
 * address (name*domain) per row, with an optional name. Parsing reuses the
 * address book importer; validation uses lib/stellarFederation.
 */

import { parseAddressBookCsv } from "@/lib/addressBook";
import {
  isFederationAddress,
  isValidStellarPublicKey,
  normalizeFederationAddress,
} from "@/lib/stellarFederation";

export const MEMBER_INVITE_CSV_TEMPLATE_FILENAME = "member-invites-template.csv";
export const MAX_MEMBER_INVITE_CSV_ROWS = 200;

export type MemberInviteRowStatus = "valid" | "invalid" | "resolving";

export interface MemberInviteRow {
  /** 1-based line number in the file (header counted), for error messages. */
  line: number;
  name: string;
  /** Address exactly as written in the file. */
  input: string;
  status: MemberInviteRowStatus;
  error?: string;
  /** Stellar account ID (G...) to invite; filled in once a federation address resolves. */
  accountId?: string;
  /** Normalized `name*domain`, when the row used a federation address. */
  federationAddress?: string;
}

export function buildMemberInviteTemplateCsv(): string {
  return [
    "address,name",
    "GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H,Amara Okafor",
    "ada*lobstr.co,Ada Bello",
    "GCEZWKCA5VLDNRLN3RPRJMRZOX3Z6G5CHCGSNFHEYVXM3XOJMDS674JZ,",
  ].join("\r\n");
}

export function downloadMemberInviteTemplate(): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([buildMemberInviteTemplateCsv()], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = MEMBER_INVITE_CSV_TEMPLATE_FILENAME;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function looksLikeAddress(value: string): boolean {
  return /^G[A-Z2-7]{55}$/i.test(value.trim()) || value.includes("*");
}

function hasHeaderRow(csvText: string): boolean {
  const firstLine = csvText.replace(/^\uFEFF/, "").trim().split(/\r?\n/, 1)[0] ?? "";
  return firstLine
    .split(",")
    .map((cell) => cell.toLowerCase().replace(/[^a-z]/g, ""))
    .some((cell) => ["address", "wallet", "stellaraddress", "name", "label"].includes(cell));
}

/** Validates one address cell without network access. Federation rows come back `resolving`. */
function validateAddress(input: string): Pick<MemberInviteRow, "status" | "error" | "accountId" | "federationAddress"> {
  const value = input.trim();
  if (!value) return { status: "invalid", error: "Missing wallet or federation address" };

  if (value.includes("*")) {
    return isFederationAddress(value)
      ? { status: "resolving", federationAddress: normalizeFederationAddress(value) }
      : { status: "invalid", error: "Invalid federation address — use the format name*domain.com" };
  }

  const upper = value.toUpperCase();
  if (/^G[A-Z2-7]{55}$/.test(upper)) {
    return isValidStellarPublicKey(upper)
      ? { status: "valid", accountId: upper }
      : { status: "invalid", error: "Invalid Stellar address — the checksum doesn't match, check for typos" };
  }

  return { status: "invalid", error: "Not a Stellar wallet address (G…) or federation address (name*domain.com)" };
}

/**
 * Parses and validates an invite CSV. Accepts `address,name` (any column order
 * when a header row is present) and header-less files in either order.
 */
export function parseMemberInviteCsv(csvText: string): MemberInviteRow[] {
  const headerOffset = hasHeaderRow(csvText) ? 2 : 1;
  const records = parseAddressBookCsv(csvText).slice(0, MAX_MEMBER_INVITE_CSV_ROWS);

  return markDuplicateRows(
    records.map((record, index) => {
      // The shared parser defaults to `name,address`; swap when the file is `address,name`.
      let name = record.label;
      let input = record.address;
      if (looksLikeAddress(name) && !looksLikeAddress(input)) {
        [name, input] = [input, name];
      }
      return { line: index + headerOffset, name: name.trim(), input: input.trim(), ...validateAddress(input) };
    })
  );
}

/** Flags rows that point at the same account (or federation address) as an earlier row. */
export function markDuplicateRows(rows: MemberInviteRow[]): MemberInviteRow[] {
  const firstLineByKey = new Map<string, number>();
  return rows.map((row) => {
    if (row.status === "invalid") return row;
    const keys = [row.accountId, row.federationAddress].filter((k): k is string => Boolean(k));
    const duplicateOf = keys.map((key) => firstLineByKey.get(key)).find((line) => line !== undefined);
    if (duplicateOf !== undefined) {
      return { ...row, status: "invalid" as const, error: `Duplicate of row ${duplicateOf}` };
    }
    keys.forEach((key) => firstLineByKey.set(key, row.line));
    return row;
  });
}

export function summarizeMemberInviteRows(rows: MemberInviteRow[]) {
  return {
    total: rows.length,
    valid: rows.filter((r) => r.status === "valid").length,
    invalid: rows.filter((r) => r.status === "invalid").length,
    resolving: rows.filter((r) => r.status === "resolving").length,
  };
}
