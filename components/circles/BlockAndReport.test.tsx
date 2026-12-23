import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DiscussionThread from "./DiscussionThread";
import CircleReportsPanel from "./CircleReportsPanel";
import BlockedUsersSection from "@/components/settings/BlockedUsersSection";
import { filterBlockedMessages } from "@/hooks/useCircleModeration";
import type { Comment } from "@/types/discussion";

const CURRENT_USER = "0x23g43gdaa8f2c5b1e9d0f7a34bc6e12d8a9f5c3b";
const OTHER_USER = "0xemeka4b2c8f1d9e0a7b3c5d6e8f2a1b4c7d9e0f";
const ORGANIZER = "0xamina5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b";

const SAMPLE_COMMENTS: Comment[] = [
  {
    id: "c1",
    circleId: "1",
    author: OTHER_USER,
    displayName: "Emeka",
    body: "Abusive message content",
    createdAt: new Date("2025-07-01T10:00:00Z"),
  },
  {
    id: "c2",
    circleId: "1",
    author: CURRENT_USER,
    displayName: "You",
    body: "My own message",
    createdAt: new Date("2025-07-01T10:05:00Z"),
  },
];

describe("Block and Report User Flow", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("blocks a user in discussion, hides their messages and DMs, and allows unblocking in settings", () => {
    render(
      <DiscussionThread
        comments={SAMPLE_COMMENTS}
        currentAddress={CURRENT_USER}
        circleId="1"
        organizerAddress={ORGANIZER}
      />
    );

    expect(screen.getByText("Abusive message content")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Block/i }));

    expect(screen.queryByText("Abusive message content")).toBeNull();
    expect(screen.getByText("My own message")).toBeTruthy();

    // Direct messages from blocked user are also filtered out
    const dms = [
      { id: "dm1", senderAddress: OTHER_USER, text: "Unwanted DM" },
      { id: "dm2", senderAddress: ORGANIZER, text: "Organizer DM" },
    ];
    expect(filterBlockedMessages(dms, [OTHER_USER])).toEqual([
      { id: "dm2", senderAddress: ORGANIZER, text: "Organizer DM" },
    ]);

    // Blocked users list in settings shows user and allows unblocking
    render(<BlockedUsersSection />);
    expect(screen.getByText("Emeka")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Unblock" }));
    expect(screen.getByText("You have not blocked any users.")).toBeTruthy();
  });

  it("submits a report with reason category and optional details and shows it to circle organizers", () => {
    const onModerationAction = vi.fn();

    render(
      <DiscussionThread
        comments={SAMPLE_COMMENTS}
        currentAddress={CURRENT_USER}
        circleId="1"
        organizerAddress={ORGANIZER}
        onModerationAction={onModerationAction}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Report/i }));

    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Reason category"), {
      target: { value: "spam" },
    });
    fireEvent.change(screen.getByLabelText(/Additional details/i), {
      target: { value: "Repeated scam links" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit report" }));

    expect(onModerationAction).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "user_reported",
        targetAddress: OTHER_USER,
        reason: "spam",
      })
    );

    // Organizer sees reports for their circle
    render(<CircleReportsPanel circleId="1" />);
    expect(screen.getByText("Spam or scam")).toBeTruthy();
    expect(screen.getByText("Repeated scam links")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Mark resolved/i }));
    expect(screen.getByText("Resolved")).toBeTruthy();
  });
});
