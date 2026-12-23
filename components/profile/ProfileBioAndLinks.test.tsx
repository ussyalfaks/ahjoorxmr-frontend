import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import ProfileBioAndLinks from "./ProfileBioAndLinks";
import {
  MAX_BIO_LENGTH,
  MAX_SOCIAL_LINKS,
  sanitizeBio,
  sanitizeSocialLinks,
  saveProfileDetails,
  validateSocialUrl,
} from "@/lib/profileDetails";

describe("profileDetails validation", () => {
  it("caps bio at 160 characters", () => {
    const longBio = "a".repeat(200);
    expect(sanitizeBio(longBio)).toHaveLength(MAX_BIO_LENGTH);
  });

  it("validates http/https URLs and rejects unsafe or invalid URLs", () => {
    expect(validateSocialUrl("https://x.com/ahjoor").valid).toBe(true);
    expect(validateSocialUrl("http://example.org/profile").valid).toBe(true);
    expect(validateSocialUrl("javascript:alert(1)").valid).toBe(false);
    expect(validateSocialUrl("not-a-url").valid).toBe(false);
    expect(validateSocialUrl("").valid).toBe(false);
  });

  it("limits social links to 3 valid URLs", () => {
    const links = sanitizeSocialLinks([
      "https://x.com/one",
      "javascript:alert(1)",
      "https://github.com/two",
      "https://example.com/three",
      "https://example.com/four",
    ]);
    expect(links).toHaveLength(MAX_SOCIAL_LINKS);
    expect(links).toEqual([
      "https://x.com/one",
      "https://github.com/two",
      "https://example.com/three",
    ]);
  });
});

describe("ProfileBioAndLinks", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("renders bio and validated links with rel=noopener noreferrer", () => {
    render(
      <ProfileBioAndLinks
        address="0xabc123"
        initialBio="Saving consistently every month."
        initialLinks={["https://x.com/saver", "javascript:alert(1)"]}
      />
    );

    expect(screen.getByText("Saving consistently every month.")).toBeTruthy();
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe("https://x.com/saver");
    expect(links[0].getAttribute("target")).toBe("_blank");
    expect(links[0].getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("loads saved bio and links from localStorage for the profile address", () => {
    saveProfileDetails("0xabc123", {
      bio: "Updated bio from settings",
      socialLinks: ["https://github.com/ahjoor"],
    });

    render(<ProfileBioAndLinks address="0xabc123" />);
    expect(screen.getByText("Updated bio from settings")).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe(
      "https://github.com/ahjoor"
    );
  });
});
