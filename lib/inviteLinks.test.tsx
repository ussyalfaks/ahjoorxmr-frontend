import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildInviteUrl,
  createInviteLink,
  getInviteLink,
  getInviteLinks,
  getInviteStatus,
  getInviteUsage,
  redeemInviteLink,
  revokeInviteLink,
} from "@/lib/inviteLinks";

describe("invite links: expiry, revocation and usage limits", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("computes expiresAt from the chosen expiry window and treats an unexpired link as active", () => {
    const link = createInviteLink("circle-1", "24h", null);

    expect(link.expiresAt).toBe(new Date("2026-01-02T00:00:00.000Z").toISOString());
    expect(getInviteStatus(link)).toBe("active");

    const foreverLink = createInviteLink("circle-1", "never", null);
    expect(foreverLink.expiresAt).toBeNull();
  });

  it("marks a link expired once the current time passes expiresAt, even with uses remaining", () => {
    const link = createInviteLink("circle-1", "24h", 5);

    const justBeforeExpiry = new Date("2026-01-01T23:59:59.999Z").getTime();
    expect(getInviteStatus(link, justBeforeExpiry)).toBe("active");

    const atOrAfterExpiry = new Date("2026-01-02T00:00:00.000Z").getTime();
    expect(getInviteStatus(link, atOrAfterExpiry)).toBe("expired");

    vi.setSystemTime(new Date("2026-01-03T00:00:00.000Z"));
    const result = redeemInviteLink(link.token);
    expect(result.status).toBe("expired");
    expect(getInviteLink(link.token)?.uses).toBe(0);
  });

  it("marks a revoked link as revoked and blocks redemption even while otherwise active", () => {
    const link = createInviteLink("circle-1", "7d", null);

    revokeInviteLink(link.token);

    const revoked = getInviteLink(link.token);
    expect(revoked?.revokedAt).not.toBeNull();
    expect(getInviteStatus(revoked)).toBe("revoked");

    const result = redeemInviteLink(link.token);
    expect(result.status).toBe("revoked");
    expect(getInviteUsage("circle-1")).toHaveLength(0);
  });

  it("gives revocation priority over expiry and usage-limit status for the same link", () => {
    const link = createInviteLink("circle-1", "24h", 1);
    vi.setSystemTime(new Date("2026-01-05T00:00:00.000Z"));

    expect(getInviteStatus(link)).toBe("expired");

    revokeInviteLink(link.token);
    const revoked = getInviteLink(link.token);
    expect(getInviteStatus(revoked)).toBe("revoked");
  });

  it("exhausts a link once maxUses is reached and stops counting further redemptions", () => {
    const link = createInviteLink("circle-1", "never", 2);

    const first = redeemInviteLink(link.token);
    expect(first.status).toBe("active");
    expect(getInviteLink(link.token)?.uses).toBe(1);

    const second = redeemInviteLink(link.token);
    expect(second.status).toBe("active");
    expect(getInviteLink(link.token)?.uses).toBe(2);

    const afterLimit = getInviteLink(link.token);
    expect(getInviteStatus(afterLimit)).toBe("exhausted");

    const third = redeemInviteLink(link.token);
    expect(third.status).toBe("exhausted");
    expect(getInviteLink(link.token)?.uses).toBe(2);
    expect(getInviteUsage("circle-1")).toHaveLength(2);
  });

  it("normalizes a zero or negative maxUses to unlimited", () => {
    const zeroUses = createInviteLink("circle-1", "never", 0);
    expect(zeroUses.maxUses).toBeNull();
    expect(getInviteStatus(zeroUses)).toBe("active");

    const negativeUses = createInviteLink("circle-1", "never", -3);
    expect(negativeUses.maxUses).toBeNull();
  });

  it("returns not_found status for a missing or unknown token", () => {
    expect(getInviteStatus(undefined)).toBe("not_found");
    expect(getInviteLink("does-not-exist")).toBeUndefined();

    const result = redeemInviteLink("does-not-exist");
    expect(result.status).toBe("not_found");
    expect(result.link).toBeUndefined();
  });

  it("scopes getInviteLinks to the requested circle and orders newest first", () => {
    const circleOneFirst = createInviteLink("circle-1", "never", null);
    vi.setSystemTime(new Date("2026-01-01T00:00:01.000Z"));
    const circleTwo = createInviteLink("circle-2", "never", null);
    vi.setSystemTime(new Date("2026-01-01T00:00:02.000Z"));
    const circleOneSecond = createInviteLink("circle-1", "never", null);

    const circleOneLinks = getInviteLinks("circle-1");
    expect(circleOneLinks.map((l) => l.token)).toEqual([circleOneSecond.token, circleOneFirst.token]);
    expect(getInviteLinks("circle-2")).toEqual([circleTwo]);
  });

  it("records a usage entry for each successful redemption and builds a shareable invite URL", () => {
    const link = createInviteLink("circle-1", "never", null);

    redeemInviteLink(link.token);
    const usage = getInviteUsage("circle-1");
    expect(usage).toHaveLength(1);
    expect(usage[0]).toMatchObject({ token: link.token, circleId: "circle-1" });
    expect(usage[0].usedAt).toBe(new Date("2026-01-01T00:00:00.000Z").toISOString());

    expect(buildInviteUrl(link.token)).toBe(`${window.location.origin}/invite/${link.token}`);
  });
});
