/** sessionStorage keys written before redirecting to Stripe. */
export const CHECKOUT_STORAGE = {
  previousSubscriptionId: "checkout:previousSubscriptionId",
  kind: "checkout:kind",
} as const;

export const readCheckoutContext = (): {
  previousSubscriptionId: number | null;
  kind: "subscribe" | "upgrade" | null;
} => {
  try {
    const prev = sessionStorage.getItem(
      CHECKOUT_STORAGE.previousSubscriptionId
    );
    const kind = sessionStorage.getItem(CHECKOUT_STORAGE.kind);
    return {
      previousSubscriptionId: prev ? Number(prev) : null,
      kind: kind === "subscribe" || kind === "upgrade" ? kind : null,
    };
  } catch {
    return { previousSubscriptionId: null, kind: null };
  }
};

export const clearCheckoutContext = () => {
  try {
    sessionStorage.removeItem(CHECKOUT_STORAGE.previousSubscriptionId);
    sessionStorage.removeItem(CHECKOUT_STORAGE.kind);
  } catch {
    // ignore
  }
};
