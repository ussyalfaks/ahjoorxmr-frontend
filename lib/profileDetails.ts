export const MAX_BIO_LENGTH = 160;
export const MAX_SOCIAL_LINKS = 3;

export interface ProfileDetails {
  bio: string;
  socialLinks: string[];
}

export interface UrlValidationResult {
  valid: boolean;
  normalized?: string;
  error?: string;
}

const PROFILE_DETAILS_PREFIX = "ahjoorxmr:profile-details:";

export function validateSocialUrl(raw: string): UrlValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: "URL cannot be empty." };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return {
        valid: false,
        error: "URL must start with https:// or http://",
      };
    }
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      return { valid: false, error: "Enter a valid domain name." };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, error: "Enter a valid URL (e.g. https://x.com/handle)." };
  }
}

export function sanitizeBio(bio: string): string {
  return bio.slice(0, MAX_BIO_LENGTH);
}

export function sanitizeSocialLinks(links: string[]): string[] {
  const validLinks: string[] = [];
  for (const link of links) {
    if (validLinks.length >= MAX_SOCIAL_LINKS) break;
    const trimmed = link.trim();
    if (!trimmed) continue;
    const check = validateSocialUrl(trimmed);
    if (check.valid && check.normalized) {
      validLinks.push(check.normalized);
    }
  }
  return validLinks;
}

export function getSavedProfileDetails(address: string): ProfileDetails | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(`${PROFILE_DETAILS_PREFIX}${address.toLowerCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ProfileDetails>;
    return {
      bio: typeof parsed.bio === "string" ? sanitizeBio(parsed.bio) : "",
      socialLinks: Array.isArray(parsed.socialLinks)
        ? sanitizeSocialLinks(parsed.socialLinks)
        : [],
    };
  } catch {
    return null;
  }
}

export function saveProfileDetails(address: string, details: ProfileDetails): void {
  if (typeof window === "undefined") return;
  try {
    const payload: ProfileDetails = {
      bio: sanitizeBio(details.bio),
      socialLinks: sanitizeSocialLinks(details.socialLinks),
    };
    localStorage.setItem(
      `${PROFILE_DETAILS_PREFIX}${address.toLowerCase()}`,
      JSON.stringify(payload)
    );
  } catch {
    // ignore storage errors
  }
}

export function formatLinkLabel(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    const path = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/$/, "");
    return `${host}${path}`;
  } catch {
    return url;
  }
}
