// ===============================================================
// Web Push — store-aware helpers on top of webpush-crypto.ts
// ===============================================================

import {
  getPushSubscriptionsForUser,
  removePushSubscriptionByEndpoint,
} from "@/lib/store";
import {
  isWebPushConfigured,
  getVapidPublicKey,
  sendWebPush,
} from "@/lib/webpush-crypto";

export {
  isWebPushConfigured,
  getVapidPublicKey,
  sendWebPush,
} from "@/lib/webpush-crypto";

/**
 * Convenience helper: deliver a push to every subscription a user owns.
 * Prunes subscriptions the push service reports as gone (404/410).
 * Safe to call even when web push is not configured (no-op).
 */
export async function sendWebPushToUser(
  userId: string,
  payload: { title: string; body: string; url?: string; [k: string]: unknown }
): Promise<{ sent: number; pruned: number }> {
  if (!isWebPushConfigured()) return { sent: 0, pruned: 0 };
  const subs = getPushSubscriptionsForUser(userId);
  let sent = 0;
  let pruned = 0;
  for (const sub of subs) {
    try {
      const status = await sendWebPush(
        { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
        payload
      );
      if (status >= 200 && status < 300) sent++;
      else if (status === 404 || status === 410) {
        removePushSubscriptionByEndpoint(sub.endpoint);
        pruned++;
      }
    } catch {
      /* best-effort */
    }
  }
  return { sent, pruned };
}
