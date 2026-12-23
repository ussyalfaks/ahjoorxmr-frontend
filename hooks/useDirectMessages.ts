"use client";

import { useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DIRECT_MESSAGES_EVENT, DIRECT_MESSAGES_STORAGE_KEY, messagesApi } from "@/lib/api/messages";
import { queryKeys } from "@/lib/queryKeys";
import { filterBlockedMessages, useUserSafety } from "@/hooks/useCircleModeration";

/** Refetches DM queries when messages change in this tab or another one. */
function useMessagesSync() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const invalidate = () => queryClient.invalidateQueries({ queryKey: queryKeys.messages.all() });
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === DIRECT_MESSAGES_STORAGE_KEY) invalidate();
    };
    window.addEventListener(DIRECT_MESSAGES_EVENT, invalidate);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(DIRECT_MESSAGES_EVENT, invalidate);
      window.removeEventListener("storage", onStorage);
    };
  }, [queryClient]);
}

/** The viewer's conversations, with blocked members hidden. */
export function useConversations(viewer: string) {
  useMessagesSync();
  const { isBlocked } = useUserSafety();
  const query = useQuery({
    queryKey: queryKeys.messages.conversations(viewer),
    queryFn: () => messagesApi.listConversations(viewer),
  });
  const conversations = useMemo(
    () => (query.data ?? []).filter((c) => !isBlocked(c.otherAddress)),
    [query.data, isBlocked],
  );
  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  return { ...query, conversations, totalUnread };
}

/** Messages with one member, with anything from a blocked sender filtered out. */
export function useConversation(viewer: string, other: string | null) {
  useMessagesSync();
  const { blockedUsers } = useUserSafety();
  const query = useQuery({
    queryKey: queryKeys.messages.thread(viewer, other ?? ""),
    queryFn: () => messagesApi.getMessages(viewer, other as string),
    enabled: Boolean(other),
  });
  const messages = useMemo(
    () => filterBlockedMessages(query.data ?? [], blockedUsers.map((u) => u.address)),
    [query.data, blockedUsers],
  );
  return { ...query, messages };
}

/** Whether the viewer may message `other` (shared circle, not blocked). */
export function useCanMessage(viewer: string, other: string | null) {
  return useQuery({
    queryKey: queryKeys.messages.eligibility(viewer, other ?? ""),
    queryFn: () => messagesApi.checkCanMessage(viewer, other as string),
    enabled: Boolean(other),
    retry: false,
  });
}

export function useSendDirectMessage(viewer: string, other: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => messagesApi.sendMessage(viewer, other as string, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.messages.all() }),
  });
}

export function useMarkConversationRead(viewer: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (other: string) => messagesApi.markConversationRead(viewer, other),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.messages.conversations(viewer) }),
  });
}
