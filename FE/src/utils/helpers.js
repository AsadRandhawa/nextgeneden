// URL helpers for DigitalOcean Spaces preference and normalization
export const SPACES_HOST_HINTS = ['digitaloceanspaces.com'];

export const isSpacesUrl = (url) => {
  if (!url) return false;
  const lower = String(url).toLowerCase();
  return SPACES_HOST_HINTS.some((h) => lower.includes(h));
};

export const normalizeSpacesUrl = (url) => {
  try {
    if (!isSpacesUrl(url)) return url;
    const u = new URL(url);
    // Fix duplicated bucket like bucket.bucket.region.digitaloceanspaces.com
    const m = u.hostname.match(/^([^.]+)\.\1\.(.+)$/);
    if (m) {
      u.hostname = `${m[1]}.${m[2]}`;
    }
    return u.toString();
  } catch (_) {
    return url;
  }
};

export const preferSpaces = (primary, fallback) => {
  if (isSpacesUrl(primary)) return normalizeSpacesUrl(primary);
  if (isSpacesUrl(fallback)) return normalizeSpacesUrl(fallback);
  return primary || fallback || null;
};
