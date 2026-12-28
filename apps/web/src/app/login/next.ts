/**
 * Where to go after signing in. Only an invite link (/join/<token> or
 * /heirloom/<token>) is allowed, so a crafted login link can't send people to another site.
 */
export function safeNext(value: unknown): string | null {
  return typeof value === "string" && /^\/(join|heirloom)\/[0-9a-f]{64}$/.test(value) ? value : null;
}
