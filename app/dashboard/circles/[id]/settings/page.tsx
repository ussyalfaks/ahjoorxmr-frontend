"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Archive, RotateCcw, Shuffle, ShieldAlert } from "lucide-react";
import CirclePauseControls from "@/components/circles/CirclePauseControls";
import {
  OrganizerControls,
  type Circle as OrganizerCircle,
  type CircleRole,
} from "@/components/circles/OrganizerControls";
import { useToast } from "@/components/ui/Toast";
import type { CircleJoinRequest, PenaltyConfig } from "@/types/circle";
import PayoutDrawModal from "@/components/circles/PayoutDrawModal";
import { getPayoutDraw, type PayoutDraw } from "@/lib/payoutDraw";
import AutoPaySection from "@/components/circles/AutoPaySection";
import AnnouncementComposer from "@/components/circles/AnnouncementComposer";
import { getCircleRules, saveCircleRules } from "@/lib/circleRules";
import CircleImageUploader from "@/components/circles/CircleImageUploader";
import { JOIN_REQUESTS_UPDATED_EVENT } from "@/lib/joinRequests";
import CircleInvitePanel from "@/components/circles/CircleInvitePanel";
import MemberInviteCsvImport from "@/components/circles/MemberInviteCsvImport";
import {
  getCircleFaq,
  addFaqItem,
  updateFaqItem,
  removeFaqItem,
  reorderFaqItems,
  type FaqItem,
} from "@/lib/circleFaq";
import { getParticipantProfile, getTrustScore } from "@/lib/participantProfile";
import CircleReportsPanel from "@/components/circles/CircleReportsPanel";
import CircleAutoRenewCard from "@/components/circles/CircleAutoRenewCard";
import { getStoredCircle } from "@/lib/circleRenewal";
import ProposalsSection from "@/components/proposals/ProposalsSection";

const REQUESTS_KEY = "ahjoorxmr:circle-join-requests";
const NOTIFICATIONS_KEY = "ahjoorxmr:notifications";

const CURRENT_WALLET = "0x23g43gdaa8f2c5b1e9d0f7a34bc6e12d8a9f5c3b";

interface SettingsCircle {
  id: string;
  name: string;
  description: string;
  creator: string;
  status: "active" | "completed" | "pending";
  participants: { address: string; displayName?: string; role: CircleRole }[];
  contribution: string;
  duration: string;
  /** Whether any round has taken a contribution yet — gates the payout draw. */
  hasContributions: boolean;
}

// Mirrors the mock circles used elsewhere in the dashboard (same ids/creators),
// kept local to this page like the rest of the dashboard's mock data sources.
const CIRCLES: Record<string, SettingsCircle> = {
  "1": {
    id: "1",
    name: "Family savings",
    description: "Monthly savings pool for family emergencies and shared goals.",
    creator: "0xemeka4b2c8f1d9e0a7b3c5d6e8f2a1b4c7d9e0f",
    status: "active",
    participants: [
      { address: CURRENT_WALLET, role: "co-organizer" },
      { address: "0xemeka4b2c8f1d9e0a7b3c5d6e8f2a1b4c7d9e0f", role: "organizer" },
      { address: "0x111abc2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8", role: "participant" },
    ],
    contribution: "50 USDT",
    duration: "2 Days",
    hasContributions: true,
  },
  "2": {
    id: "2",
    name: "School fees",
    description: "Pooled contributions to cover termly school fees on rotation.",
    creator: "0xemmanuel9c3d5e7f1a2b4c6d8e0f2a3b5c7d9e1",
    status: "active",
    participants: [
      { address: CURRENT_WALLET, role: "participant" },
      { address: "0x222def3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9", role: "organizer" },
      { address: "0x333abc1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7", role: "participant" },
      { address: "0x444def2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8", role: "participant" },
    ],
    contribution: "40 USDT",
    duration: "12 Days",
    hasContributions: true,
  },
  "3": {
    id: "3",
    name: "Community Fund",
    description: "Community-run pool supporting local projects each round.",
    creator: CURRENT_WALLET,
    status: "active",
    participants: [
      { address: CURRENT_WALLET, role: "organizer" },
      { address: "0x333abc1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7", role: "participant" },
      { address: "0x444def2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8", role: "participant" },
    ],
    contribution: "25 USDT",
    duration: "5 Days",
    hasContributions: false,
  },
};

function truncate(address: string) {
  return `${address.slice(0, 8)}…${address.slice(-6)}`;
}

export default function CircleSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const storedCircle = getStoredCircle(id);
  const circle: SettingsCircle | null =
    CIRCLES[id] ??
    (storedCircle
      ? {
          id: storedCircle.id,
          name: storedCircle.name,
          description: storedCircle.description ?? "",
          creator: storedCircle.creator,
          status: storedCircle.status,
          participants: (storedCircle.participants ?? []).map((p) => ({
            address: p.address,
            role: p.role,
          })),
          contribution: storedCircle.contribution,
          duration: storedCircle.duration,
          hasContributions: false,
        }
      : null);
  const { showToast } = useToast();

  const [name, setName] = useState(circle?.name ?? "");
  const [description, setDescription] = useState(circle?.description ?? "");
  const [contribution, setContribution] = useState(circle?.contribution.replace(/[^\d.]/g, "") ?? "");
  const [roundDuration, setRoundDuration] = useState(circle?.duration.replace(/[^\d.]/g, "") ?? "");
  const [savingDetails, setSavingDetails] = useState(false);
  const [savingContribution, setSavingContribution] = useState(false);
  const [rulesMarkdown, setRulesMarkdown] = useState(() => getCircleRules(id)?.markdown ?? "");
  const [rulesUpdatedAt, setRulesUpdatedAt] = useState(() => getCircleRules(id)?.updatedAt ?? null);
  const [savingRules, setSavingRules] = useState(false);
  const [penaltyEnabled, setPenaltyEnabled] = useState(false);
  const [penaltyType, setPenaltyType] = useState<PenaltyConfig["type"]>("percentage");
  const [penaltyValue, setPenaltyValue] = useState("");
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const contributionAmount = parseFloat(contribution) || 0;
  const penaltyNumericValue = parseFloat(penaltyValue) || 0;
  const penaltyIsValid =
    !penaltyEnabled ||
    (penaltyNumericValue > 0 &&
      (penaltyType === "percentage"
        ? penaltyNumericValue <= 100
        : penaltyNumericValue <= contributionAmount));
  const [status, setStatus] = useState<SettingsCircle["status"] | null>(circle?.status ?? null);
  const [roles, setRoles] = useState<Record<string, CircleRole>>(() =>
    Object.fromEntries(circle?.participants.map((participant) => [participant.address, participant.role]) ?? [])
  );
  const [showDrawModal, setShowDrawModal] = useState(false);
  const [payoutDraw, setPayoutDraw] = useState<PayoutDraw | null>(() => (circle ? getPayoutDraw(circle.id) : null));
  const [joinRequests, setJoinRequests] = useState<CircleJoinRequest[]>([]);

  // FAQ state
  const [faqItems, setFaqItems] = useState<FaqItem[]>(() => getCircleFaq(id));
  const [faqQuestion, setFaqQuestion] = useState("");
  const [faqAnswer, setFaqAnswer] = useState("");
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(REQUESTS_KEY);
      if (raw) {
        setJoinRequests(JSON.parse(raw));
      }
    } catch {
      // ignore
    }
  }, []);

  if (!circle) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-24 px-6">
        <p className="text-[var(--muted)] mb-4">Circle not found.</p>
        <Link href="/dashboard/circles" className="text-[#4B6B76] hover:underline text-sm">
          Back to Circles
        </Link>
      </div>
    );
  }

  const currentRole = roles[CURRENT_WALLET] ?? "participant";
  const isOrganizer = circle.creator.toLowerCase() === CURRENT_WALLET.toLowerCase();
  const canManageCircle = isOrganizer || currentRole === "co-organizer";

  if (!canManageCircle) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-24 px-6">
        <div className="mb-7 w-16 h-16 rounded-2xl flex items-center justify-center bg-[var(--ov-0a)] border border-[var(--ov-14)]">
          <ShieldAlert size={30} className="text-[var(--muted)]" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <h1 className="font-sora font-bold text-2xl text-[var(--text)] mb-2">Access denied</h1>
        <p className="text-[var(--muted)] text-sm max-w-sm mb-8">
          Only the organizer or a co-organizer of &ldquo;{circle.name}&rdquo; can view its settings.
        </p>
        <Link
          href={`/dashboard/circles/${circle.id}`}
          className="inline-flex items-center gap-2 bg-[#4B6B76] hover:bg-[#3D5A64] text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Circle
        </Link>
      </div>
    );
  }

  const organizerCircle: OrganizerCircle = {
    id: circle.id,
    creatorAddress: circle.creator,
    members: circle.participants.map((participant) => ({
      ...participant,
      role: roles[participant.address] ?? participant.role,
    })),
    status: status === "active" ? "active" : "closed",
  };

  async function handleSaveDetails() {
    setSavingDetails(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      showToast({ title: "Circle details updated", variant: "success" });
    } finally {
      setSavingDetails(false);
    }
  }

  async function handleSaveContribution() {
    if (!penaltyIsValid) return;
    setSavingContribution(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      showToast({
        title: "Round settings updated",
        message: "This takes effect from the next round.",
        variant: "success",
      });
    } finally {
      setSavingContribution(false);
    }
  }

  async function handleSaveRules() {
    setSavingRules(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const saved = saveCircleRules(circle.id, rulesMarkdown);
      setRulesUpdatedAt(saved?.updatedAt ?? null);
      showToast({ title: saved ? "Circle rules published" : "Circle rules removed", variant: "success" });
    } finally {
      setSavingRules(false);
    }
  }

  async function handleRemoveMember(address: string) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    showToast({ title: "Member removed", message: truncate(address), variant: "success" });
  }

  async function handleChangeRole(address: string, role: CircleRole) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    setRoles((current) => ({ ...current, [address]: role }));
    showToast({
      title: role === "co-organizer" ? "Co-organizer promoted" : "Co-organizer demoted",
      message: truncate(address),
      variant: "success",
    });
  }

  async function handleCloseCircle() {
    await new Promise((resolve) => setTimeout(resolve, 400));
    showToast({ title: "Circle closed", variant: "success" });
    setStatus("completed");
  }

  async function handleExtendRound(extraDays: number) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    showToast({ title: `Round extended by ${extraDays} day${extraDays === 1 ? "" : "s"}`, variant: "success" });
  }

  async function handleArchive() {
    setArchiving(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      showToast({ title: "Circle archived", variant: "success" });
    } finally {
      setArchiving(false);
      setShowArchiveModal(false);
    }
  }

  function fmtAddr(address: string) {
    return address.length <= 12 ? address : `${address.slice(0, 6)}...${address.slice(-4)}`;
  }

  const handleProofDecision = (proof: ContributionProofSubmission, decision: "approved" | "rejected") => {
    const notifications = JSON.parse(localStorage.getItem(NOTIFICATIONS_KEY) ?? "[]");
    localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify([
      {
        id: `proof-${proof.id}-${Date.now()}`,
        type: "payment_confirmed",
        title: decision === "approved" ? "Payment proof approved" : "Payment proof rejected",
        description:
          decision === "approved"
            ? `Your off-chain payment proof for round ${proof.round} (${proof.amount}) was approved and marked as paid.`
            : `Your off-chain payment proof for round ${proof.round} (${proof.amount}) was rejected.${proof.rejectionReason ? ` Reason: ${proof.rejectionReason}` : ""}`,
        timestamp: new Date().toISOString(),
        href: `/dashboard/circles/${proof.circleId}`,
        circleId: proof.circleId,
        read: false,
      },
      ...notifications,
    ]));
    showToast({
      title: decision === "approved" ? "Proof approved" : "Proof rejected",
      message:
        decision === "approved"
          ? `${proof.memberName || fmtAddr(proof.memberAddress)}'s contribution was marked as paid.`
          : `${proof.memberName || fmtAddr(proof.memberAddress)} was notified of the rejection.`,
      variant: decision === "approved" ? "success" : "info",
    });
  };

  function updateRequest(request: CircleJoinRequest, nextStatus: "approved" | "rejected") {
    const organizerNote = window.prompt("Optional note for the requester:")?.trim() ?? "";
    const updated = { ...request, status: nextStatus, organizerNote, updatedAt: new Date().toISOString() };
    const requests = JSON.parse(localStorage.getItem(REQUESTS_KEY) ?? "[]") as CircleJoinRequest[];
    localStorage.setItem(REQUESTS_KEY, JSON.stringify(requests.map((item) => item.id === request.id ? updated : item)));
    window.dispatchEvent(new CustomEvent(JOIN_REQUESTS_UPDATED_EVENT, { detail: { circleId: request.circleId } }));
    setJoinRequests((current) => current.map((item) => item.id === request.id ? updated : item));
    const notifications = JSON.parse(localStorage.getItem(NOTIFICATIONS_KEY) ?? "[]");
    localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify([
      ...notifications,
      {
        id: `join-request-${request.id}-${nextStatus}`,
        type: "join_request",
        title: `Join request ${nextStatus}`,
        description: `${request.circleName} join request was ${nextStatus}.${organizerNote ? ` Note: ${organizerNote}` : ""}`,
        timestamp: updated.updatedAt,
        href: `/dashboard/circles/${request.circleId}`,
        circleId: request.circleId,
        read: false,
      },
    ]));
  }

  return (
    <div className="space-y-8 pb-20 md:pb-0 max-w-3xl">
      {/* Back + Title */}
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={`/dashboard/circles/${circle.id}`}
          className="text-[var(--muted)] hover:text-[var(--text)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76] rounded"
          aria-label="Back to Circle"
        >
          <ArrowLeft size={20} />
        </Link>
        <h1 className="text-2xl font-bold font-sora text-[var(--text)]">Circle Settings</h1>
        <span className="rounded-full bg-[#4B6B7622] px-2.5 py-1 text-[10px] font-medium text-[#4B6B76] uppercase tracking-wide">
          {currentRole === "co-organizer" ? "Co-Organizer" : "Organizer"}
        </span>
      </div>

      {/* Circle details */}
      <section className="bg-[var(--content)] p-6 rounded-2xl space-y-5">
        <h2 className="text-lg font-bold font-sora text-[var(--text)]">Circle Details</h2>
        <div>
          <label htmlFor="circle-name" className="block text-xs text-[var(--muted)] mb-1.5">
            Circle name
          </label>
          <input
            id="circle-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-xl px-4 py-2.5 text-[var(--text)] text-sm focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
          />
        </div>
        <div>
          <label htmlFor="circle-description" className="block text-xs text-[var(--muted)] mb-1.5">
            Description
          </label>
          <textarea
            id="circle-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-xl px-4 py-2.5 text-[var(--text)] text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
          />
        </div>
        <button
          type="button"
          disabled={savingDetails}
          onClick={handleSaveDetails}
          className="px-5 py-2.5 bg-[#4B6B76] hover:bg-[#3D5A64] disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
        >
          {savingDetails ? "Saving..." : "Save Details"}
        </button>
      </section>

      <section className="bg-[var(--content)] p-6 rounded-2xl space-y-5">
        <div>
          <h2 className="text-lg font-bold font-sora text-[var(--text)]">Circle Images</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">Personalize how this circle appears in discovery and on its detail page. Images are cropped before they are saved.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <CircleImageUploader circleId={circle.id} kind="icon" label="Circle icon" description="A square mark used in compact circle lists." aspectRatio={1} />
          <CircleImageUploader circleId={circle.id} kind="cover" label="Cover image" description="A wide image shown on discovery cards and the detail page." aspectRatio={16 / 9} />
        </div>
      </section>

      <section className="space-y-5 rounded-2xl bg-[var(--content)] p-6">
        <div>
          <h2 className="text-lg font-bold font-sora text-[var(--text)]">Circle Rules / Constitution</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">Publish contribution expectations, penalty policy, and conduct guidelines for participants to review before joining.</p>
        </div>
        <div>
          <label htmlFor="circle-rules" className="mb-1.5 block text-xs text-[var(--muted)]">Rules in Markdown</label>
          <textarea
            id="circle-rules"
            rows={10}
            value={rulesMarkdown}
            onChange={(event) => setRulesMarkdown(event.target.value)}
            placeholder={'## Contribution expectations\n- Contributions are due by Friday at 18:00 UTC.\n\n## Conduct\nTreat every participant with respect.'}
            className="w-full resize-y rounded-xl border border-[var(--ov-14)] bg-[var(--ov-0a)] px-4 py-3 font-mono text-sm text-[var(--text)] placeholder:text-[var(--faint)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
          />
          <p className="mt-2 text-xs text-[var(--muted)]">Supports headings, bold text, and bulleted or numbered lists. HTML is removed when displayed.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" disabled={savingRules} onClick={handleSaveRules} className="rounded-lg bg-[#4B6B76] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#3D5A64] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]">
            {savingRules ? "Publishing..." : "Publish Rules"}
          </button>
          {rulesUpdatedAt && <p className="text-xs text-[var(--muted)]">Last updated {new Date(rulesUpdatedAt).toLocaleString()}</p>}
        </div>
      </section>

      {/* Round settings */}
      <section className="bg-[var(--content)] p-6 rounded-2xl space-y-4">
        <div>
          <h2 className="text-lg font-bold font-sora text-[var(--text)]">Round Settings</h2>
          <p className="text-xs text-[var(--muted)] mt-1">
            Changes only apply to future rounds — the round in progress is unaffected.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="contribution-amount" className="block text-xs text-[var(--muted)] mb-1.5">
              Contribution amount (USDT)
            </label>
            <input
              id="contribution-amount"
              type="number"
              min={1}
              value={contribution}
              onChange={(e) => setContribution(e.target.value)}
              className="w-32 bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-xl px-4 py-2.5 text-[var(--text)] text-sm focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
            />
          </div>
          <div>
            <label htmlFor="round-duration" className="block text-xs text-[var(--muted)] mb-1.5">
              Round duration (days)
            </label>
            <input
              id="round-duration"
              type="number"
              min={1}
              value={roundDuration}
              onChange={(e) => setRoundDuration(e.target.value)}
              className="w-32 bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-xl px-4 py-2.5 text-[var(--text)] text-sm focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
            />
          </div>
          <button
            type="button"
            disabled={savingContribution || !penaltyIsValid}
            onClick={handleSaveContribution}
            className="px-4 py-2.5 bg-[var(--ov-0a)] hover:bg-[var(--ov-14)] disabled:opacity-60 text-[var(--text)] text-sm font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
          >
            {savingContribution ? "Saving..." : "Save Round Settings"}
          </button>
        </div>
        <div className="border-t border-[var(--ov-14)] pt-4">
          <label className="flex items-start gap-3 cursor-pointer" htmlFor="circle-penalty-enabled">
            <input
              id="circle-penalty-enabled"
              type="checkbox"
              checked={penaltyEnabled}
              onChange={(e) => setPenaltyEnabled(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[var(--ov-14)] text-[#4B6B76] focus:ring-[#4B6B76]"
            />
            <span>
              <span className="block text-sm font-medium text-[var(--text)]">Late contribution penalty</span>
              <span className="block text-xs text-[var(--muted)] mt-0.5">Apply a fee when a contribution misses its deadline.</span>
            </span>
          </label>
          {penaltyEnabled && (
            <div className="mt-3 grid max-w-md grid-cols-2 gap-3">
              <div>
                <label htmlFor="circle-penalty-type" className="block text-xs text-[var(--muted)] mb-1.5">Penalty type</label>
                <select
                  id="circle-penalty-type"
                  value={penaltyType}
                  onChange={(e) => setPenaltyType(e.target.value as PenaltyConfig["type"])}
                  className="w-full bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-xl px-3 py-2.5 text-[var(--text)] text-sm focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
                >
                  <option value="percentage">Percentage</option>
                  <option value="fixed">Fixed amount</option>
                </select>
              </div>
              <div>
                <label htmlFor="circle-penalty-value" className="block text-xs text-[var(--muted)] mb-1.5">
                  {penaltyType === "percentage" ? "Percentage" : "Amount (USDT)"}
                </label>
                <input
                  id="circle-penalty-value"
                  type="number"
                  min="0.01"
                  max={penaltyType === "percentage" ? 100 : contributionAmount || undefined}
                  step="0.01"
                  value={penaltyValue}
                  onChange={(e) => setPenaltyValue(e.target.value)}
                  placeholder={penaltyType === "percentage" ? "e.g. 5" : "e.g. 2"}
                  className="w-full bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-xl px-3 py-2.5 text-[var(--text)] text-sm placeholder:text-[var(--faint)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
                />
              </div>
            </div>
          )}
          {penaltyEnabled && !penaltyIsValid && (
            <p className="mt-2 text-xs text-red-400">Enter a positive penalty up to 100%, or no more than the contribution amount.</p>
          )}
          <p className="mt-3 text-xs text-[var(--muted)]">
            Participant terms: {penaltyEnabled && penaltyIsValid
              ? penaltyType === "percentage" ? `${penaltyValue}% of the contribution is due when late.` : `${penaltyValue} USDT is due when late.`
              : "No late contribution penalty."}
          </p>
        </div>
      </section>

      {/* Participants + extend round + close early (reuses organizer-check logic) */}
      <OrganizerControls
        circle={organizerCircle}
        connectedAddress={CURRENT_WALLET}
        onRemoveMember={handleRemoveMember}
        onChangeRole={handleChangeRole}
        onCloseCircle={handleCloseCircle}
        onExtendRound={handleExtendRound}
      />

      <ContributionProofQueue circleId={circle.id} onDecision={handleProofDecision} />

      {/* Broadcast announcement tool */}
      <AnnouncementComposer circleId={circle.id} circleName={circle.name} organizerAddress={CURRENT_WALLET} />

      {/* Auto-Pay management */}
      <AutoPaySection
        circleId={circle.id}
        defaultAmount={circle.contribution}
        roundDuration={circle.duration}
        variant="manage"
      />

      {/* Payout order draw */}
      {!circle.hasContributions && (
        <section className="bg-[var(--content)] p-6 rounded-2xl space-y-4">
          <div>
            <h2 className="text-lg font-bold font-sora text-[var(--text)]">Payout Order</h2>
            <p className="text-xs text-[var(--muted)] mt-1">
              Randomly assign each participant&apos;s payout round with a transparent, auditable
              draw. Only available before the circle&apos;s first contribution.
            </p>
          </div>
          {payoutDraw ? (
            <div className="space-y-3">
              <ol className="space-y-1.5">
                {payoutDraw.order.map((address, i) => (
                  <li
                    key={address}
                    className="flex items-center justify-between rounded-lg bg-[var(--ov-05)] px-3 py-2 text-sm"
                  >
                    <span className="text-[var(--faint)] text-xs">Round {i + 1}</span>
                    <span className="font-mono text-[var(--text)]">{truncate(address)}</span>
                  </li>
                ))}
              </ol>
              <p className="text-[10px] text-[var(--faint)] font-mono">
                Seed {payoutDraw.seed} · {new Date(payoutDraw.timestamp).toLocaleString()}
              </p>
              <button
                type="button"
                onClick={() => setShowDrawModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--ov-0a)] hover:bg-[var(--ov-14)] text-sm text-[var(--text)] font-medium rounded-lg transition-colors"
              >
                <RotateCcw size={14} aria-hidden="true" />
                Re-run Draw
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowDrawModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#4B6B76] hover:bg-[#3D5A64] text-white text-sm font-medium rounded-lg transition-colors"
            >
              <Shuffle size={16} aria-hidden="true" />
              Run Payout Draw
            </button>
          )}
        </section>
      )}

      {/* Auto-Renew & Next Cycle Section */}
      <CircleAutoRenewCard
        circle={
          storedCircle ?? {
            id: circle.id,
            name: circle.name,
            creator: circle.creator,
            status: circle.status,
            currentRound: 1,
            totalRounds: circle.participants.length,
            contribution: circle.contribution,
            duration: circle.duration,
            participants: circle.participants,
          }
        }
        currentWallet={CURRENT_WALLET}
      />

      <CircleInvitePanel circleId={circle.id} circleName={circle.name} />

      <MemberInviteCsvImport circleId={circle.id} circleName={circle.name} />

      <section className="bg-[var(--content)] p-6 rounded-2xl space-y-4">
        <div>
          <h2 className="text-lg font-bold font-sora text-[var(--text)]">Join Requests</h2>
          <p className="text-xs text-[var(--muted)] mt-1">Review requests from participants who want to join this private circle.</p>
        </div>
        {joinRequests.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No join requests yet.</p>
        ) : (
          <ul className="divide-y divide-[var(--ov-14)] rounded-xl border border-[var(--ov-14)]">
            {joinRequests.map((request) => {
              const profile = getParticipantProfile(request.requester);
              const trust = getTrustScore(profile);
              const latePayments = profile.totalContributions - profile.onTimeContributions;
              const hasWarning = latePayments >= 2 || trust.score < 65;
              return (
                <li key={request.id} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-sm text-[var(--text)]">{request.requester}</p>
                      <p className="text-xs text-[var(--muted)]">{request.note || "No note provided"}</p>
                    </div>
                    <span className={`rounded-full px-2 py-1 text-xs font-medium ${request.status === "pending" ? "bg-[var(--status-pending-bg)] text-[var(--status-pending)]" : request.status === "approved" ? "bg-[var(--status-paid-bg)] text-[var(--status-paid)]" : "bg-[var(--status-missed-bg)] text-[var(--status-missed)]"}`}>
                      {request.status}
                    </span>
                  </div>
                  {/* Reliability stats — Issue #242 */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded-full bg-[var(--ov-0a)] text-[var(--muted)]">
                      Trust: <strong className="text-[var(--text)]">{trust.score}/100</strong> · {trust.label}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--ov-0a)] text-[var(--muted)]">
                      Circles completed: <strong className="text-[var(--text)]">{profile.circlesCompleted}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--ov-0a)] text-[var(--muted)]">
                      Late payments: <strong className="text-[var(--text)]">{latePayments}</strong>
                    </span>
                    {hasWarning && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 font-medium">
                        <ShieldAlert size={11} aria-hidden="true" /> Reliability warning
                      </span>
                    )}
                    <a
                      href={`/dashboard/profile?address=${request.requester}`}
                      className="text-[#4B6B76] hover:underline"
                    >
                      View profile →
                    </a>
                  </div>
                  {request.status === "pending" && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => updateRequest(request, "approved")} className="rounded-lg bg-[#4B6B76] px-3 py-2 text-xs font-medium text-white">Approve</button>
                      <button type="button" onClick={() => updateRequest(request, "rejected")} className="rounded-lg border border-red-400 px-3 py-2 text-xs font-medium text-red-400">Reject</button>
                    </div>
                  )}
                  {request.organizerNote && <p className="text-xs text-[var(--muted)]">Organizer note: {request.organizerNote}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Circle FAQ editor — Issue #246 */}
      <section className="bg-[var(--content)] p-6 rounded-2xl space-y-4">
        <div>
          <h2 className="text-lg font-bold font-sora text-[var(--text)]">Circle FAQ</h2>
          <p className="text-xs text-[var(--muted)] mt-1">
            Publish answers to common member questions. Members see these on the circle page.
          </p>
        </div>
        {faqItems.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No FAQ items yet. Add the first one below.</p>
        ) : (
          <ul className="space-y-2">
            {faqItems.map((item, idx) => (
              <li key={item.id} className="rounded-xl border border-[var(--ov-14)] p-4 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-[var(--text)]">{item.question}</p>
                  <div className="flex gap-1 shrink-0">
                    {idx > 0 && (
                      <button type="button" onClick={() => setFaqItems(reorderFaqItems(circle.id, idx, idx - 1))} className="text-xs text-[var(--muted)] px-1.5 py-0.5 rounded hover:bg-[var(--ov-0a)]">↑</button>
                    )}
                    {idx < faqItems.length - 1 && (
                      <button type="button" onClick={() => setFaqItems(reorderFaqItems(circle.id, idx, idx + 1))} className="text-xs text-[var(--muted)] px-1.5 py-0.5 rounded hover:bg-[var(--ov-0a)]">↓</button>
                    )}
                    <button type="button" onClick={() => { setEditingFaqId(item.id); setFaqQuestion(item.question); setFaqAnswer(item.answer); }} className="text-xs text-[#4B6B76] px-1.5 py-0.5 rounded hover:bg-[var(--ov-0a)]">Edit</button>
                    <button type="button" onClick={() => setFaqItems(removeFaqItem(circle.id, item.id))} className="text-xs text-red-400 px-1.5 py-0.5 rounded hover:bg-[var(--ov-0a)]">Remove</button>
                  </div>
                </div>
                <p className="text-xs text-[var(--muted)]">{item.answer}</p>
              </li>
            ))}
          </ul>
        )}
        <div className="space-y-2 pt-2 border-t border-[var(--ov-14)]">
          <p className="text-xs font-medium text-[var(--muted)]">{editingFaqId ? "Edit item" : "Add new item"}</p>
          <input
            type="text"
            value={faqQuestion}
            onChange={(e) => setFaqQuestion(e.target.value)}
            placeholder="Question"
            className="w-full bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-xl px-3 py-2.5 text-[var(--text)] text-sm placeholder:text-[var(--faint)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76]"
          />
          <textarea
            value={faqAnswer}
            onChange={(e) => setFaqAnswer(e.target.value)}
            placeholder="Answer"
            rows={3}
            className="w-full bg-[var(--ov-0a)] border border-[var(--ov-14)] rounded-xl px-3 py-2.5 text-[var(--text)] text-sm placeholder:text-[var(--faint)] focus:outline-none focus:ring-2 focus:ring-[#4B6B76] resize-none"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!faqQuestion.trim() || !faqAnswer.trim()}
              onClick={() => {
                if (!faqQuestion.trim() || !faqAnswer.trim()) return;
                if (editingFaqId) {
                  setFaqItems(updateFaqItem(circle.id, editingFaqId, faqQuestion, faqAnswer));
                  setEditingFaqId(null);
                } else {
                  setFaqItems(addFaqItem(circle.id, faqQuestion, faqAnswer));
                }
                setFaqQuestion("");
                setFaqAnswer("");
              }}
              className="rounded-lg bg-[#4B6B76] px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              {editingFaqId ? "Save changes" : "Add item"}
            </button>
            {editingFaqId && (
              <button type="button" onClick={() => { setEditingFaqId(null); setFaqQuestion(""); setFaqAnswer(""); }} className="rounded-lg border border-[var(--ov-14)] px-3 py-2 text-xs text-[var(--muted)]">Cancel</button>
            )}
          </div>
        </div>
      </section>

      {/* Member reports (organizers) */}
      <CircleReportsPanel circleId={circle.id} />

      {/* Pause / resume */}
      <CirclePauseControls
        circleId={circle.id}
        circleName={circle.name}
        actor={CURRENT_WALLET}
        participants={circle.participants.map((p) => p.address)}
        canPause={status === "active"}
      />

      {/* Archive circle */}
      <section className="bg-[var(--content)] p-6 rounded-2xl space-y-3">
        <h2 className="text-lg font-bold font-sora text-[var(--text)]">Archive Circle</h2>
        <p className="text-sm text-[var(--muted)]">
          Archiving hides this circle from active lists once every round has completed. It stays
          disabled while a round is still active.
        </p>
        <button
          type="button"
          disabled={status === "active"}
          onClick={() => setShowArchiveModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#FF5B5B1a] hover:bg-[#FF5B5B29] disabled:opacity-40 disabled:cursor-not-allowed text-[#FF5B5B] text-sm font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5B5B]"
        >
          <Archive size={16} aria-hidden="true" />
          Archive Circle
        </button>
      </section>

      {showArchiveModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="archive-modal-title"
          className="fixed inset-0 z-200 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
          onClick={() => !archiving && setShowArchiveModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[var(--modal)] border border-[var(--ov-14)] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 id="archive-modal-title" className="text-base font-semibold text-[var(--text)]">
              Archive this circle?
            </h4>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Archived circles are hidden from active circle lists. This can&apos;t be undone from
              here.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={archiving}
                onClick={() => setShowArchiveModal(false)}
                className="rounded-lg border border-[var(--ov-14)] px-3.5 py-2 text-sm text-[var(--text)] hover:bg-[var(--ov-0a)] transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={archiving}
                onClick={handleArchive}
                className="rounded-lg bg-[#FF5B5B] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#e14e4e] transition-colors disabled:opacity-70"
              >
                {archiving ? "Archiving..." : "Yes, archive"}
              </button>
            </div>
          </div>
        </div>
      )}

      <PayoutDrawModal
        open={showDrawModal}
        onClose={() => setShowDrawModal(false)}
        circleId={circle.id}
        participantAddresses={circle.participants.map((p) => p.address)}
        onDrawFinalized={setPayoutDraw}
      />
    </div>
  );
}
