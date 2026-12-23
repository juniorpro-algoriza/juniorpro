import { atom } from "jotai";

/**
 * Set when the browser comes back from Stripe. The URL params (`modal`,
 * `sessionId`) are removed right away so a refresh never re-runs the check;
 * the result modal is rendered from this atom instead.
 */
export const paymentReturnAtom = atom<{ sessionId: string | null } | null>(
  null
);
