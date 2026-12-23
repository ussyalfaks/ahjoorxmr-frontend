"use client";

import { useMemo, useState, useCallback, useSyncExternalStore } from "react";
import type { Circle } from "@/types/circle";
import type {
  BlockedUser,
  ModerationEvent,
  ReportReasonCategory,
  UserReport,
} from "@/types/discussion";

const BLOCKED_USERS_KEY = "ahjoorxmr:blocked-users";
const CIRCLE_REPORTS_KEY = "ahjoorxmr:circle-reports";
const SAFETY_SYNC_EVENT = "ahjoorxmr:moderation-safety-change";

function notifySafetyChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(SAFETY_SYNC_EVENT));
  }
}

function subscribeSafetyStore(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(SAFETY_SYNC_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SAFETY_SYNC_EVENT, callback);
  };
}

function readBlockedUsersRaw(): string {
  if (typeof window === "undefined") return "[]";
  try {
    return localStorage.getItem(BLOCKED_USERS_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function readReportsRaw(): string {
  if (typeof window === "undefined") return "[]";
  try {
    return localStorage.getItem(CIRCLE_REPORTS_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

export function getBlockedUsers(): BlockedUser[] {
  try {
    const parsed = JSON.parse(readBlockedUsersRaw());
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addBlockedUser(address: string, alias?: string): BlockedUser[] {
  const current = getBlockedUsers();
  const normalized = address.toLowerCase();
  if (current.some((u) => u.address.toLowerCase() === normalized)) {
    return current;
  }
  const next: BlockedUser[] = [
    ...current,
    { address, alias, blockedAt: new Date().toISOString() },
  ];
  try {
    localStorage.setItem(BLOCKED_USERS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  notifySafetyChange();
  return next;
}

export function removeBlockedUser(address: string): BlockedUser[] {
  const normalized = address.toLowerCase();
  const next = getBlockedUsers().filter(
    (u) => u.address.toLowerCase() !== normalized
  );
  try {
    localStorage.setItem(BLOCKED_USERS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  notifySafetyChange();
  return next;
}

export function getCircleReports(circleId?: string): UserReport[] {
  try {
    const parsed = JSON.parse(readReportsRaw());
    const list: UserReport[] = Array.isArray(parsed) ? parsed : [];
    return circleId ? list.filter((r) => r.circleId === circleId) : list;
  } catch {
    return [];
  }
}

export function createUserReport(input: {
  circleId: string;
  reportedAddress: string;
  reportedAlias?: string;
  reporterAddress: string;
  reason: ReportReasonCategory;
  details?: string;
  messageId?: string;
}): UserReport {
  const report: UserReport = {
    id: `report-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    circleId: input.circleId,
    reportedAddress: input.reportedAddress,
    reportedAlias: input.reportedAlias,
    reporterAddress: input.reporterAddress,
    reason: input.reason,
    details: input.details?.trim() || undefined,
    messageId: input.messageId,
    createdAt: new Date().toISOString(),
    status: "open",
  };
  const next = [report, ...getCircleReports()];
  try {
    localStorage.setItem(CIRCLE_REPORTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  notifySafetyChange();
  return report;
}

export function updateReportStatus(
  reportId: string,
  status: "open" | "resolved"
): UserReport[] {
  const next = getCircleReports().map((r) =>
    r.id === reportId ? { ...r, status } : r
  );
  try {
    localStorage.setItem(CIRCLE_REPORTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  notifySafetyChange();
  return next;
}

/**
 * Filters out messages or direct messages (DMs) authored by blocked users.
 */
export function filterBlockedMessages<
  T extends { author?: string; senderAddress?: string },
>(messages: T[], blockedAddresses: Set<string> | string[]): T[] {
  const blockedSet =
    blockedAddresses instanceof Set
      ? new Set(Array.from(blockedAddresses).map((a) => a.toLowerCase()))
      : new Set(blockedAddresses.map((a) => a.toLowerCase()));

  if (blockedSet.size === 0) return messages;
  return messages.filter((msg) => {
    const addr = (msg.author ?? msg.senderAddress ?? "").toLowerCase();
    return !addr || !blockedSet.has(addr);
  });
}

export function useUserSafety() {
  const blockedRaw = useSyncExternalStore(
    subscribeSafetyStore,
    readBlockedUsersRaw,
    () => "[]"
  );

  const blockedUsers = useMemo<BlockedUser[]>(() => {
    try {
      const parsed = JSON.parse(blockedRaw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [blockedRaw]);

  const blockedSet = useMemo(
    () => new Set(blockedUsers.map((u) => u.address.toLowerCase())),
    [blockedUsers]
  );

  const isBlocked = useCallback(
    (address: string) => blockedSet.has(address.toLowerCase()),
    [blockedSet]
  );

  const blockUser = useCallback((address: string, alias?: string) => {
    return addBlockedUser(address, alias);
  }, []);

  const unblockUser = useCallback((address: string) => {
    return removeBlockedUser(address);
  }, []);

  return {
    blockedUsers,
    isBlocked,
    blockUser,
    unblockUser,
  };
}

export function useCircleReports(circleId?: string) {
  const reportsRaw = useSyncExternalStore(
    subscribeSafetyStore,
    readReportsRaw,
    () => "[]"
  );

  const reports = useMemo<UserReport[]>(() => {
    try {
      const parsed = JSON.parse(reportsRaw);
      const list: UserReport[] = Array.isArray(parsed) ? parsed : [];
      return circleId ? list.filter((r) => r.circleId === circleId) : list;
    } catch {
      return [];
    }
  }, [reportsRaw, circleId]);

  const resolveReport = useCallback((reportId: string) => {
    return updateReportStatus(reportId, "resolved");
  }, []);

  return {
    reports,
    resolveReport,
  };
}

export interface ParticipantLike {
  address: string;
  role?: "organizer" | "co-organizer" | "participant" | string;
}

export interface CircleModerationTarget {
  id?: string;
  creator?: string;
  isOrganizer?: boolean;
  isCoOrganizer?: boolean;
  participants?: ParticipantLike[];
}

export interface CircleModerationPermissions {
  isOrganizer: boolean;
  isCoOrganizer: boolean;
  canModerate: boolean;
  canPin: boolean;
  canUnpin: boolean;
  canDeleteComment: (authorAddress?: string) => boolean;
  canModerateComment: (authorAddress?: string) => boolean;
}

interface UseCircleModerationOptions {
  circleId: string;
  organizerAddress: string;
  onModerationAction?: (action: ModerationEvent) => void;
}

export interface CircleDiscussionModeration {
  isOrganizer: (address: string) => boolean;
  isMuted: (address: string) => boolean;
  isMessageRemoved: (messageId: string) => boolean;
  removeMessage: (
    messageId: string,
    authorAddress: string,
    reason?: string
  ) => ModerationEvent;
  muteParticipant: (address: string, reason?: string) => ModerationEvent;
  unmuteParticipant: (address: string) => void;
  mutedParticipants: string[];
  removedMessageIds: string[];
  blockedUsers: BlockedUser[];
  isBlocked: (address: string) => boolean;
  blockUser: (address: string, alias?: string, actorAddress?: string) => void;
  unblockUser: (address: string, actorAddress?: string) => void;
  reportUser: (input: {
    reportedAddress: string;
    reportedAlias?: string;
    reporterAddress: string;
    reason: ReportReasonCategory;
    details?: string;
    messageId?: string;
  }) => UserReport;
  reports: UserReport[];
  resolveReport: (reportId: string) => UserReport[];
}

function isThreadModerationOptions(
  arg: CircleModerationTarget | Circle | UseCircleModerationOptions | null | undefined
): arg is UseCircleModerationOptions {
  return Boolean(
    arg &&
      typeof arg === "object" &&
      "circleId" in arg &&
      "organizerAddress" in arg
  );
}

/**
 * Returns moderation capabilities for the current user in a circle.
 */
export function useCircleModeration(
  circle?: CircleModerationTarget | Circle | null,
  currentAddress?: string
): CircleModerationPermissions;
export function useCircleModeration(
  options: UseCircleModerationOptions
): CircleDiscussionModeration;
export function useCircleModeration(
  circleOrOptions?:
    | CircleModerationTarget
    | Circle
    | UseCircleModerationOptions
    | null,
  currentAddress?: string
): CircleModerationPermissions | CircleDiscussionModeration {
  const isThreadMode = isThreadModerationOptions(circleOrOptions);
  const circleId = isThreadMode ? circleOrOptions.circleId : "";
  const organizerAddress = isThreadMode ? circleOrOptions.organizerAddress : "";
  const onModerationAction = isThreadMode
    ? circleOrOptions.onModerationAction
    : undefined;

  const [mutedParticipants, setMutedParticipants] = useState<Set<string>>(
    new Set()
  );
  const [removedMessageIds, setRemovedMessageIds] = useState<Set<string>>(
    new Set()
  );

  const safety = useUserSafety();
  const { reports, resolveReport } = useCircleReports(
    isThreadMode ? circleId : undefined
  );

  const isOrganizerFn = useCallback(
    (address: string) =>
      address.toLowerCase() === organizerAddress.toLowerCase(),
    [organizerAddress]
  );

  const isMuted = useCallback(
    (address: string) => mutedParticipants.has(address.toLowerCase()),
    [mutedParticipants]
  );

  const isMessageRemoved = useCallback(
    (messageId: string) => removedMessageIds.has(messageId),
    [removedMessageIds]
  );

  const removeMessage = useCallback(
    (messageId: string, authorAddress: string, reason?: string) => {
      setRemovedMessageIds((prev) => new Set(prev).add(messageId));

      const event: ModerationEvent = {
        type: "message_removed",
        targetAddress: authorAddress,
        targetMessageId: messageId,
        actorAddress: organizerAddress,
        circleId,
        timestamp: new Date(),
        reason,
      };

      onModerationAction?.(event);
      return event;
    },
    [circleId, organizerAddress, onModerationAction]
  );

  const muteParticipant = useCallback(
    (address: string, reason?: string) => {
      setMutedParticipants((prev) => new Set(prev).add(address.toLowerCase()));

      const event: ModerationEvent = {
        type: "participant_muted",
        targetAddress: address,
        actorAddress: organizerAddress,
        circleId,
        timestamp: new Date(),
        reason,
      };

      onModerationAction?.(event);
      return event;
    },
    [circleId, organizerAddress, onModerationAction]
  );

  const unmuteParticipant = useCallback((address: string) => {
    setMutedParticipants((prev) => {
      const next = new Set(prev);
      next.delete(address.toLowerCase());
      return next;
    });
  }, []);

  const blockUser = useCallback(
    (address: string, alias?: string, actorAddress = "") => {
      safety.blockUser(address, alias);
      onModerationAction?.({
        type: "user_blocked",
        targetAddress: address,
        actorAddress,
        circleId,
        timestamp: new Date(),
      });
    },
    [safety, onModerationAction, circleId]
  );

  const unblockUser = useCallback(
    (address: string, actorAddress = "") => {
      safety.unblockUser(address);
      onModerationAction?.({
        type: "user_unblocked",
        targetAddress: address,
        actorAddress,
        circleId,
        timestamp: new Date(),
      });
    },
    [safety, onModerationAction, circleId]
  );

  const reportUser = useCallback(
    (input: {
      reportedAddress: string;
      reportedAlias?: string;
      reporterAddress: string;
      reason: ReportReasonCategory;
      details?: string;
      messageId?: string;
    }) => {
      const report = createUserReport({ ...input, circleId });
      onModerationAction?.({
        type: "user_reported",
        targetAddress: input.reportedAddress,
        targetMessageId: input.messageId,
        actorAddress: input.reporterAddress,
        circleId,
        timestamp: new Date(),
        reason: input.reason,
      });
      return report;
    },
    [circleId, onModerationAction]
  );

  const permissions = useMemo<CircleModerationPermissions>(() => {
    const circle = isThreadMode ? null : circleOrOptions;
    if (!circle || !currentAddress) {
      return {
        isOrganizer: false,
        isCoOrganizer: false,
        canModerate: false,
        canPin: false,
        canUnpin: false,
        canDeleteComment: () => false,
        canModerateComment: () => false,
      };
    }

    const addrLower = currentAddress.toLowerCase();
    const directOrganizer =
      "isOrganizer" in circle ? Boolean(circle.isOrganizer) : false;
    const directCoOrganizer =
      "isCoOrganizer" in circle ? Boolean(circle.isCoOrganizer) : false;
    const isCreator =
      "creator" in circle &&
      Boolean(circle.creator) &&
      circle.creator!.toLowerCase() === addrLower;

    let roleOrganizer = false;
    let roleCoOrganizer = false;
    if ("participants" in circle && Array.isArray(circle.participants)) {
      const match = circle.participants.find(
        (p) => p.address.toLowerCase() === addrLower
      );
      if (match?.role === "organizer") roleOrganizer = true;
      if (match?.role === "co-organizer") roleCoOrganizer = true;
    }

    const isOrg = directOrganizer || isCreator || roleOrganizer;
    const isCoOrg = directCoOrganizer || roleCoOrganizer;
    const canMod = isOrg || isCoOrg;

    return {
      isOrganizer: isOrg,
      isCoOrganizer: isCoOrg,
      canModerate: canMod,
      canPin: canMod,
      canUnpin: canMod,
      canDeleteComment: (authorAddress?: string) => {
        if (!authorAddress) return canMod;
        return canMod || authorAddress.toLowerCase() === addrLower;
      },
      canModerateComment: (authorAddress?: string) => {
        if (!authorAddress) return canMod;
        return canMod || authorAddress.toLowerCase() === addrLower;
      },
    };
  }, [isThreadMode, circleOrOptions, currentAddress]);

  if (isThreadMode) {
    return {
      isOrganizer: isOrganizerFn,
      isMuted,
      isMessageRemoved,
      removeMessage,
      muteParticipant,
      unmuteParticipant,
      mutedParticipants: Array.from(mutedParticipants),
      removedMessageIds: Array.from(removedMessageIds),
      blockedUsers: safety.blockedUsers,
      isBlocked: safety.isBlocked,
      blockUser,
      unblockUser,
      reportUser,
      reports,
      resolveReport,
    };
  }

  return permissions;
}
