# Payments

A read-only view of payments. Admins can ask Stripe for the current state, but can't edit a payment, refund it or set its status. Read [API basics](01-api-basics.md) first.

## Endpoints

| Action            | Request                               |
| ----------------- | ------------------------------------- |
| List              | `GET /api/admin/payment`              |
| Stats             | `GET /api/admin/payment/stats`        |
| Details           | `GET /api/admin/payment/{id}`         |
| Check with Stripe | `POST /api/admin/payment/verify/{id}` |

### List

`SearchText` matches part of the Stripe id, or the enabler's name or email.

| Filter               | Type   | Meaning                          |
| -------------------- | ------ | -------------------------------- |
| `Status`             | number | Payment status                   |
| `EnablerId`          | number |                                  |
| `Provider`           | text   | Exact name, for example `Stripe` |
| `ProviderPaymentId`  | text   | Exact Stripe id                  |
| `DateFrom`, `DateTo` | date   | On the creation date             |

Rows have the same shape as the details below.

### Stats

Totals for the summary cards. All time, no filters.

```json
{
  "total": 42,
  "pending": 5,
  "succeeded": 30,
  "failed": 7,
  "revenue": [{ "currency": "SAR", "amount": 3015.0 }]
}
```

```ts
export interface PaymentStats {
  total: number;
  pending: number;
  succeeded: number;
  failed: number;
  revenue: { currency: string; amount: number }[]; // empty when nothing was paid
}
```

`revenue` adds up the succeeded payments, one row per currency. Never add different currencies together. Refunds made in Stripe are not subtracted.

### Details

```json
{
  "id": 1,
  "provider": "Stripe",
  "providerPaymentId": "cs_test_example",
  "amount": 100.5,
  "currency": "SAR",
  "status": 2,
  "creationDate": "2026-12-22T22:15:44",
  "modificationDate": null,
  "subscription": {
    "id": 1,
    "status": 2,
    "startDate": "2026-12-22T22:15:44",
    "endDate": "2027-03-31T23:59:59",
    "packageId": 1,
    "packageNameEn": "Basic",
    "packageNameAr": "الأساسية",
    "enablerId": 1,
    "enablerName": "Sara Ali",
    "enablerEmail": "sara@example.com"
  }
}
```

```ts
export interface Payment {
  id: number;
  provider: string;
  providerPaymentId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  creationDate: string;
  modificationDate: string | null;
  subscription: PaymentSubscription | null; // null when not linked to one
}

export interface PaymentSubscription {
  id: number;
  status: SubscriptionStatus;
  startDate: string;
  endDate: string;
  packageId: number;
  packageNameEn: string;
  packageNameAr: string;
  enablerId: number;
  enablerName: string;
  enablerEmail: string;
}
```

`creationDate` is when checkout started, not when the money was paid.

### Check with Stripe

No body. It updates our payment and, when it was paid, can activate the subscription. It is safe to repeat.

```ts
export interface PaymentVerification {
  providerState: ProviderState; // what Stripe says now
  payment: Payment; // our record after the update
}
```

`PUT /api/admin/package-subscription/verify-activation/{id}` returns the same thing, starting from a subscription id.

Choose the message from both parts of the answer:

| `providerState` | Subscription status in the answer | Message                                                                                                             |
| --------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Paid (2)        | Active                            | "Payment confirmed. The plan is active."                                                                            |
| Paid (2)        | Pending or Failed                 | "Payment confirmed, but a newer plan is active." See [Paid but not active](03-subscriptions.md#paid-but-not-active) |
| Paid (2)        | Expired or Cancelled              | "Payment confirmed. The plan has ended and wasn't reactivated."                                                     |
| Pending (1)     | Any                               | "Stripe hasn't received the payment yet."                                                                           |
| Failed (3)      | Any                               | "Stripe reports that the payment failed or the checkout expired."                                                   |

## Errors

| Status | When                                                                                   |
| ------ | -------------------------------------------------------------------------------------- |
| 400    | `DateFrom` is after `DateTo`                                                           |
| 404    | The payment doesn't exist                                                              |
| 409    | Stripe's amount, currency or subscription doesn't match ours. Contact the backend team |
| 502    | Stripe can't be reached. Nothing changed; try again                                    |

Example (502):

```json
{
  "code": "OPERATION_FAILED",
  "errorMessage": "The payment could not be verified right now. Please try again",
  "referenceCode": null
}
```

## Screens

- **List filters:** search, status, dates.
- **List columns:** id, enabler, package, amount and currency, status, created, provider.
- **Details:** all payment fields, a copy button for `providerPaymentId`, and links to the subscription and the enabler.
- **"Check with Stripe" button:** show progress while waiting, then the message above, then reload the payment.
- When `subscription` is null, show "Not linked to a subscription" and no links.
- No edit, delete, refund or "mark as paid" buttons.

## Done when

- [ ] Every field is read-only
- [ ] All five results above show the right message
- [ ] A Stripe outage shows "Try again" and changes nothing on the page
- [ ] A payment without a subscription opens normally
