"use client";

import { useMemo, useSyncExternalStore } from "react";
import { ExternalLink } from "lucide-react";
import {
  formatLinkLabel,
  getSavedProfileDetails,
  sanitizeBio,
  sanitizeSocialLinks,
} from "@/lib/profileDetails";

interface ProfileBioAndLinksProps {
  address: string;
  initialBio?: string;
  initialLinks?: string[];
}

function subscribeStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

export default function ProfileBioAndLinks({
  address,
  initialBio = "",
  initialLinks = [],
}: ProfileBioAndLinksProps) {
  const savedRaw = useSyncExternalStore(
    subscribeStorage,
    () => {
      const saved = getSavedProfileDetails(address);
      return saved ? JSON.stringify(saved) : null;
    },
    () => null
  );

  const { bio, links } = useMemo(() => {
    const fallbackBio = sanitizeBio(initialBio);
    const fallbackLinks = sanitizeSocialLinks(initialLinks);
    if (!savedRaw) return { bio: fallbackBio, links: fallbackLinks };
    try {
      const parsed = JSON.parse(savedRaw) as {
        bio?: string;
        socialLinks?: string[];
      };
      return {
        bio: parsed.bio || fallbackBio,
        links:
          parsed.socialLinks && parsed.socialLinks.length > 0
            ? parsed.socialLinks
            : fallbackLinks,
      };
    } catch {
      return { bio: fallbackBio, links: fallbackLinks };
    }
  }, [savedRaw, initialBio, initialLinks]);

  if (!bio && links.length === 0) return null;

  return (
    <div className="mt-4 space-y-3">
      {bio && (
        <p className="max-w-xl text-sm leading-6 text-[var(--text)]">{bio}</p>
      )}
      {links.length > 0 && (
        <ul
          className="flex flex-wrap gap-2 list-none p-0"
          aria-label="Social links"
        >
          {links.map((url) => (
            <li key={url}>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ov-10)] bg-[var(--modal)] px-3 py-1 text-xs font-medium text-[var(--text)] transition-colors hover:border-[#4B6B76] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B6B76]"
              >
                <span>{formatLinkLabel(url)}</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
