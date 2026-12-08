const loopbackHosts = new Set(["localhost", "127.0.0.1", "::1"]);

/** Add a same-origin dev port only for loopback requests; production must use explicit origins. */
export function trustedRequestOrigins(requestUrl: string | undefined, canonicalOrigin: string, allowLocalPort: boolean): string[] {
  const allowed = new Set([new URL(canonicalOrigin).origin]);
  if (allowLocalPort && requestUrl) {
    try {
      const requestOrigin = new URL(requestUrl);
      if (loopbackHosts.has(requestOrigin.hostname)) allowed.add(requestOrigin.origin);
    } catch {
      // Invalid request URLs never expand the configured origin allowlist.
    }
  }
  return [...allowed];
}
