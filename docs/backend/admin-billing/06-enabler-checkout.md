# Enabler checkout

An enabler picks a plan, pays on Stripe's page and comes back to our site. Read [API basics](01-api-basics.md) first.

**Coming back from Stripe doesn't mean the payment worked.** Always ask the API.

## Flow

1. The enabler picks a plan. Call `subscripe`, or `upgrade-plan` if they already have one.
2. The API returns a Stripe address. Send the browser there.
3. After paying, Stripe returns the browser to `/contributor/subscription?modal=PaymentModal&sessionId=...`. Pressing Back on Stripe returns to `/contributor/subscription`, with no `modal` or `sessionId`.
4. Send `sessionId` to `POST /api/payments/confirm`.
5. Load the current subscription and show the result.

If the enabler closes the browser after paying, the backend can still activate the plan through Stripe's own message to the API, once the backend team has set that up. So always load the current plan from the API.

## Endpoints

| Action                 | Request                                         |
| ---------------------- | ----------------------------------------------- |
| Plans                  | `GET /api/Enabler-package`                      |
| One plan               | `GET /api/Enabler-package/{id}`                 |
| Current plan           | `GET /api/Enabler-package/current-subscription` |
| Past and current plans | `GET /api/Enabler-package/subscriptions`        |
| Buy                    | `POST /api/Enabler-package/subscripe/{id}`      |
| Upgrade                | `POST /api/Enabler-package/upgrade-plan/{id}`   |
| Confirm the payment    | `POST /api/payments/confirm`                    |

`subscripe` is the real spelling. `{id}` is always the **package** id.

### Plans

Filters: paging, `SearchText`, and `DurationType` for a monthly or yearly switch.

```json
{
  "pageNumber": 1,
  "pageSize": 10,
  "pg_total": 2,
  "data": [
    {
      "id": 2,
      "nameAr": "الاحترافية",
      "nameEn": "Pro",
      "description": "Pro",
      "juniorCapacity": 5,
      "price": 250,
      "isCurrentSubscription": false,
      "packageSubscriptionId": null,
      "duration": 1,
      "durationType": 3,
      "features": [
        {
          "limitCount": 3,
          "isEnabled": true,
          "featureId": 1,
          "nameAr": "الوصول إلى المهام المجانية",
          "nameEn": "Free Missions Access",
          "description": "Allows access to free missions.",
          "type": 1,
          "key": 2
        }
      ]
    },
    {
      "id": 1,
      "nameAr": "الأساسية",
      "nameEn": "Basic",
      "description": "Basic",
      "juniorCapacity": 2,
      "price": 100.5,
      "isCurrentSubscription": true,
      "packageSubscriptionId": 1,
      "duration": 1,
      "durationType": 3,
      "features": [
        {
          "limitCount": 3,
          "isEnabled": true,
          "featureId": 1,
          "nameAr": "الوصول إلى المهام المجانية",
          "nameEn": "Free Missions Access",
          "description": "Allows access to free missions.",
          "type": 1,
          "key": 2
        }
      ]
    }
  ]
}
```

```ts
export interface Plan {
  id: number;
  nameAr: string;
  nameEn: string;
  description: string;
  juniorCapacity: number;
  price: number;
  isCurrentSubscription: boolean;
  packageSubscriptionId: number | null;
  duration: number;
  durationType: DurationType;
  features: PlanFeature[];
}

export interface PlanFeature {
  limitCount: number | null;
  isEnabled: boolean;
  featureId: number;
  nameAr: string;
  nameEn: string;
  description: string;
  type: number;
  key: FeatureKey;
}
```

### Current plan

```json
{
  "id": 1,
  "nameAr": "الأساسية",
  "nameEn": "Basic",
  "description": "Basic",
  "juniorCapacity": 2,
  "price": 100.5,
  "status": 2,
  "startDate": "2026-12-22T22:15:44",
  "endDate": "2027-03-31T23:59:59",
  "duration": 1,
  "durationType": 3,
  "juniorsAssigned": 1,
  "isPaymentConfirmed": true
}
```

```ts
export interface MySubscription {
  id: number; // the subscription id, not the package id
  nameAr: string;
  nameEn: string;
  description: string;
  juniorCapacity: number;
  price: number;
  status: SubscriptionStatus;
  startDate: string;
  endDate: string;
  duration: number;
  durationType: DurationType;
  juniorsAssigned: number;
  isPaymentConfirmed: boolean;
}
```

**404 is normal here.** It means the enabler has no active plan. Show the plans, not an error.

`GET /api/Enabler-package/subscriptions` returns a paged list of the same type, including Pending and Failed ones.

### Buy or upgrade

No body. The answer is the Stripe address as text:

```ts
const url = await api.post<string>(
  `/api/Enabler-package/subscripe/${packageId}`
);
window.location.assign(url);
```

After an upgrade, the old plan stays active until the new one is paid. The new plan's period starts when the payment is confirmed. Each call creates a new pending subscription and a new Stripe page, so disable the button after the first click.

### Confirm the payment

```json
{ "sessionId": "cs_test_example" }
```

| Answer  | Meaning                                                          |
| ------- | ---------------------------------------------------------------- |
| `true`  | Paid. Now load the current plan                                  |
| `false` | Not paid. It may be processing, failed, or the enabler went back |

It is safe to call more than once. In rare cases `true` comes back but this plan isn't active, for example if an admin cancelled it or a newer plan is already active. That is why you load the current plan afterwards.

## Errors

| Request      | Status | When                                         | What to do                                                               |
| ------------ | ------ | -------------------------------------------- | ------------------------------------------------------------------------ |
| Buy          | 409    | Already has an active plan                   | Offer Upgrade                                                            |
| Upgrade      | 400    | This is already the current plan             | Reload the plans                                                         |
| Upgrade      | 404    | No active plan, or the package doesn't exist | Offer Buy                                                                |
| Buy, Upgrade | 422    | The plan has no valid duration               | Show the API message                                                     |
| Buy, Upgrade | 500    | Stripe or the server failed                  | Show an error and "Try again"                                            |
| Confirm      | 400    | `sessionId` is empty                         | Treat it as not paid                                                     |
| Confirm      | 404    | The payment isn't this enabler's             | Show an error                                                            |
| Confirm      | 409    | Details don't match                          | "Contact support". Don't offer to pay again                              |
| Confirm      | 502    | Stripe can't be reached                      | "We couldn't check your payment. **Don't pay again.**" and "Check again" |

## Screens

### Plans page

- One card per plan: name, description, price, duration, seats, enabled features.
- Button: "Current plan" (disabled) when `isCurrentSubscription` is true, "Upgrade" when another plan is active, otherwise "Subscribe".

### Payment result

After paying, the enabler lands here with a `sessionId`. After pressing Back on Stripe they land on the plans page without one. If `sessionId` is missing or is exactly `{CHECKOUT_SESSION_ID}`, nothing was paid: show the "Not paid" state without calling the API.

```ts
async function checkPayment(sessionId: string | null) {
  if (!sessionId || sessionId.includes("CHECKOUT_SESSION_ID")) return "notPaid";
  for (let i = 0; i < 5; i++) {
    if (await confirmPayment(sessionId)) return "paid";
    await new Promise((r) => setTimeout(r, 3000));
  }
  return "notConfirmed";
}
```

| State                              | Show                                                                           |
| ---------------------------------- | ------------------------------------------------------------------------------ |
| Checking                           | "Checking your payment..." with no buttons                                     |
| Paid, and the current plan loads   | "Your plan is active", with its name and end date                              |
| Paid, but there is no current plan | "We received your payment. Please contact support to activate your plan."      |
| Not confirmed                      | "We haven't received your payment yet", with "Check again" and "Back to plans" |
| Not paid                           | "The payment wasn't completed", with "Back to plans"                           |

The current plan has no `sessionId` or package id. After an upgrade, compare its `id` with the plan from before: if it didn't change, the new plan isn't active, so show the "contact support" text. Store the old id in `sessionStorage` before going to Stripe.

After showing the result, remove `modal` and `sessionId` from the address so a refresh doesn't start again.

## Done when

- [ ] Changing the address by hand never shows "Your plan is active"
- [ ] Pressing Back on Stripe shows the plans page, not an error
- [ ] Refreshing the result page doesn't cause an error or a second payment
- [ ] When Stripe is down, the page tells the enabler not to pay again
- [ ] An enabler with no plan sees the plans, not an error
