# Subscriptions

Admins see every subscription, its payment and its history, and can extend, expire or cancel it. Read [API basics](01-api-basics.md) first.

## Endpoints

| Action                        | Request                                                      | Body                   |
| ----------------------------- | ------------------------------------------------------------ | ---------------------- |
| List                          | `GET /api/admin/package-subscription`                        |                        |
| Stats                         | `GET /api/admin/package-subscription/stats`                  |                        |
| Details                       | `GET /api/admin/package-subscription/{id}`                   |                        |
| Extend                        | `PUT /api/admin/package-subscription/extend/{id}`            | `newEndDate`, `reason` |
| Expire now                    | `PUT /api/admin/package-subscription/expire/{id}`            | `reason`               |
| Cancel                        | `PUT /api/admin/package-subscription/cancel/{id}`            | `reason`               |
| Check the payment with Stripe | `PUT /api/admin/package-subscription/verify-activation/{id}` | none                   |

Extend, expire and cancel return `true`.

### List

`SearchText` matches the enabler's name or email and the package name.

| Filter                   | Type                        |
| ------------------------ | --------------------------- |
| `EnablerId`, `PackageId` | number                      |
| `Status`                 | number, subscription status |
| `PaymentStatus`          | number, payment status      |
| `StartFrom`, `StartTo`   | date, on the start date     |
| `EndFrom`, `EndTo`       | date, on the end date       |

```json
{
  "pageNumber": 1,
  "pageSize": 10,
  "pg_total": 1,
  "data": [
    {
      "id": 1,
      "enablerId": 1,
      "enablerName": "Sara Ali",
      "enablerEmail": "sara@example.com",
      "packageId": 1,
      "packageNameEn": "Basic",
      "packageNameAr": "الأساسية",
      "price": 100.5,
      "duration": 1,
      "durationType": 3,
      "status": 2,
      "isPaymentConfirmed": true,
      "paymentId": 1,
      "paymentStatus": 2,
      "startDate": "2026-12-22T22:15:44",
      "endDate": "2027-03-31T23:59:59",
      "creationDate": "2026-12-22T22:15:44",
      "juniorCapacity": 2,
      "seatsUsed": 1
    }
  ]
}
```

```ts
export interface SubscriptionRow {
  id: number;
  enablerId: number;
  enablerName: string;
  enablerEmail: string;
  packageId: number;
  packageNameEn: string;
  packageNameAr: string;
  price: number;
  duration: number; // with durationType: 1 and Monthly = 1 month
  durationType: DurationType;
  status: SubscriptionStatus;
  isPaymentConfirmed: boolean;
  paymentId: number | null;
  paymentStatus: PaymentStatus | null;
  startDate: string;
  endDate: string;
  creationDate: string;
  juniorCapacity: number;
  seatsUsed: number;
}
```

`price`, `duration`, `juniorCapacity` and the features are what the enabler bought. They don't change when the package is edited later.

### Stats

Totals for the summary cards. All time, no filters.

```json
{
  "total": 40,
  "pending": 4,
  "active": 20,
  "failed": 6,
  "expired": 8,
  "cancelled": 2,
  "expiringSoon": 3
}
```

```ts
export interface SubscriptionStats {
  total: number;
  pending: number;
  active: number;
  failed: number;
  expired: number;
  cancelled: number;
  expiringSoon: number; // also counted in active
}
```

Each status count matches the list filtered by that `Status`. `expiringSoon` counts active subscriptions that end within the next 7 days. An active subscription whose end date has already passed is in `active` but not in `expiringSoon`.

### Details

```json
{
  "subscriptionData": {
    "id": 1,
    "enablerId": 1,
    "enablerName": "Sara Ali",
    "enablerEmail": "sara@example.com",
    "packageId": 1,
    "packageNameEn": "Basic",
    "packageNameAr": "الأساسية",
    "price": 100.5,
    "duration": 1,
    "durationType": 3,
    "status": 2,
    "isPaymentConfirmed": true,
    "paymentId": 1,
    "paymentStatus": 2,
    "startDate": "2026-12-22T22:15:44",
    "endDate": "2027-03-31T23:59:59",
    "creationDate": "2026-12-22T22:15:44",
    "juniorCapacity": 2,
    "seatsUsed": 1
  },
  "payment": {
    "id": 1,
    "provider": "Stripe",
    "providerPaymentId": "cs_test_example",
    "amount": 100.5,
    "currency": "SAR",
    "status": 2,
    "creationDate": "2026-12-22T22:15:44"
  },
  "features": [
    {
      "featureId": 1,
      "nameEn": "Free Missions Access",
      "nameAr": "الوصول إلى المهام المجانية",
      "type": 1,
      "key": 2,
      "limitCount": 3
    }
  ],
  "juniors": [
    {
      "assignmentId": 1,
      "juniorId": 3,
      "name": "Huda Ali",
      "email": "huda@example.com",
      "assignedDate": "2026-12-22T22:15:44"
    }
  ],
  "auditLog": [
    {
      "id": 1,
      "action": 4,
      "oldStatus": 2,
      "newStatus": 2,
      "oldEndDate": "2027-01-21T19:15:44",
      "newEndDate": "2027-03-31T23:59:59",
      "reason": "Service interruption",
      "actorId": "<admin user id>",
      "actorName": "Admin User",
      "creationDate": "2026-12-22T22:15:44"
    }
  ]
}
```

```ts
export interface SubscriptionDetails {
  subscriptionData: SubscriptionRow;
  payment: SubscriptionPayment | null;
  features: SubscriptionFeature[];
  juniors: SubscriptionJunior[];
  auditLog: AuditEntry[]; // newest first
}

export interface SubscriptionPayment {
  id: number;
  provider: string;
  providerPaymentId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  creationDate: string;
}

export interface SubscriptionFeature {
  featureId: number;
  nameEn: string;
  nameAr: string;
  type: number;
  key: FeatureKey;
  limitCount: number | null;
}

export interface SubscriptionJunior {
  assignmentId: number; // use this id to free the seat
  juniorId: number;
  name: string;
  email: string;
  assignedDate: string;
}

export interface AuditEntry {
  id: number;
  action: AuditAction;
  oldStatus: SubscriptionStatus;
  newStatus: SubscriptionStatus;
  oldEndDate: string;
  newEndDate: string;
  reason: string | null;
  actorId: string | null; // null = Stripe or an automatic job
  actorName: string | null;
  creationDate: string;
}
```

### Extend

```json
{ "newEndDate": "2027-03-31T23:59:59", "reason": "Service interruption" }
```

The new date must be later than the current end date and later than now. Send 23:59:59 so the chosen day is included, and [never add `Z`](01-api-basics.md#dates).

### Expire and cancel

```json
{ "reason": "Requested by the enabler" }
```

### Check the payment

Asks Stripe for the current state and updates our records. If the payment is paid, it can activate a Pending or Failed subscription. The response is described in [Payments](05-payments.md#check-with-stripe).

## Which buttons to show

| Status             | Extend | Expire | Cancel | Check payment                                           |
| ------------------ | ------ | ------ | ------ | ------------------------------------------------------- |
| Pending            |        |        | Yes    | If `paymentId` isn't null                               |
| Active             | Yes    | Yes    | Yes    | If `paymentId` isn't null                               |
| Failed             |        |        |        | If `paymentId` isn't null                               |
| Expired, Cancelled |        |        |        | If `paymentId` isn't null; it won't reactivate the plan |

The status can change while the page is open, so handle 422 even when the button was allowed.

## Errors

| Status | When                                                                                                |
| ------ | --------------------------------------------------------------------------------------------------- |
| 400    | Missing or long reason, missing date, or a filter's "from" after its "to"                           |
| 404    | The subscription doesn't exist                                                                      |
| 409    | Stripe's details don't match our payment. Contact the backend team                                  |
| 422    | The status doesn't allow the action, the new end date is too early, or there is no payment to check |
| 502    | Stripe can't be reached. Nothing changed; try again                                                 |

Example (422):

```json
{
  "code": "OPERATION_FAILED",
  "errorMessage": "يجب أن يكون تاريخ الانتهاء الجديد بعد تاريخ الانتهاء الحالي وبعد اليوم",
  "referenceCode": null
}
```

## Screens

### List

- **Filters:** search, status, payment status, package, start dates, end dates.
- **Columns:** enabler, package, price, status, payment status, start, end, seats (`seatsUsed / juniorCapacity`).
- `price` has no currency in this response. The payment has one: use `payment.currency` on the details page.

### Details

- **Header:** enabler (link), package, status and the allowed buttons.
- **Sections:** summary, features, juniors ([seat actions](04-junior-seats.md)), payment (link to [its page](05-payments.md)), history.
- **History:** action, who, when, reason. Show "System" when `actorId` is null. Show the dates only if they changed and the statuses only if they changed.

### Dialogs

| Dialog | Text                                                                        | Fields                                                                          |
| ------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Extend | Show the current end date                                                   | New date (from the day after the current end date, and not in the past), reason |
| Expire | "The plan ends now. This can't be undone."                                  | Reason                                                                          |
| Cancel | "The plan is cancelled and can't be reactivated. **No money is refunded.**" | Reason                                                                          |

For a Pending subscription, add to Cancel: "If the enabler still has the payment page open, they may still be able to pay."

### Paid but not active

A subscription can be **Pending or Failed while its payment is Succeeded**. This happens when the enabler pays an old checkout after already activating a newer plan. The API records the payment and keeps the newer plan.

Show a warning: "This plan was paid, but a newer plan is active." To switch, the admin expires or cancels the newer plan, then uses "Check payment" on this one.

If the subscription is **Cancelled with a Succeeded payment**, it can't be activated. Show: "Payment received for a cancelled plan. A refund must be made in Stripe."

## Done when

- [ ] Buttons follow the table above
- [ ] The extended date is the day the admin picked, in any browser time zone
- [ ] Cancel says that nothing is refunded
- [ ] The history appears after each action without a page refresh
- [ ] A paid plan that isn't active shows the warning
