/** Resolve the private backend origin used by server-side API proxies. */
export function getBackendUrl() {
  const configuredUrl = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL;

  if (!configuredUrl) return null;

  return configuredUrl.replace(/\/+$/, "");
}
