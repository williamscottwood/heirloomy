// Server-side check for paid features. Billing (RevenueCat) isn't built yet,
// so everyone is treated as subscribed. Replace this in Phase 3.
export function hasActiveSubscription(_userId: string): Promise<boolean> {
  return Promise.resolve(true);
}
