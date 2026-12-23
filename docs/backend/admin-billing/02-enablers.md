# Enablers

Admins find enablers, see their plan and activity, and activate or deactivate their account. Read [API basics](01-api-basics.md) first.

## Endpoints

| Action                      | Request                                         |
| --------------------------- | ----------------------------------------------- |
| List                        | `GET /api/Enabler/get-all`                      |
| Overview                    | `GET /api/admin/enabler/{id}/overview`          |
| Activate or deactivate      | `PUT /api/admin/enabler/toggle-activation/{id}` |
| Delete                      | `DELETE /api/Enabler/delete/{id}`               |
| All enablers for a dropdown | `GET /api/Enabler/look-ups`                     |

`{id}` is the enabler's `id`.

### List

Filters, besides paging and `SearchText` (name or email):

| Filter               | Type    | Meaning                                                                                                                          |
| -------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `ProjectManagerId`   | number  | Enablers of one project manager                                                                                                  |
| `IsVerified`         | boolean | Email verified                                                                                                                   |
| `IsActive`           | boolean | Account active                                                                                                                   |
| `SubscriptionStatus` | number  | `2` finds enablers with a current subscription. Other values look at the latest subscription of enablers who have no current one |

```json
{
  "pageNumber": 1,
  "pageSize": 10,
  "pg_total": 2,
  "data": [
    {
      "id": 2,
      "name": "Omar Hassan",
      "email": "omar@example.com",
      "isVerified": true,
      "isActive": true,
      "juniorsCount": 0,
      "wallet": 0,
      "points": 0,
      "joiningDate": "2026-12-22T22:15:43",
      "currentSubscriptionId": null,
      "currentPackageNameEn": null,
      "currentPackageNameAr": null,
      "currentSubscriptionEndDate": null,
      "juniorCapacity": null,
      "seatsUsed": null
    },
    {
      "id": 1,
      "name": "Sara Ali",
      "email": "sara@example.com",
      "isVerified": true,
      "isActive": true,
      "juniorsCount": 3,
      "wallet": 0,
      "points": 0,
      "joiningDate": "2026-12-22T22:15:43",
      "currentSubscriptionId": 1,
      "currentPackageNameEn": "Basic",
      "currentPackageNameAr": "الأساسية",
      "currentSubscriptionEndDate": "2027-03-31T23:59:59",
      "juniorCapacity": 2,
      "seatsUsed": 1
    }
  ]
}
```

`wallet` is always 0 for now; don't show it.

```ts
export interface EnablerRow {
  id: number;
  name: string;
  email: string;
  isVerified: boolean;
  isActive: boolean;
  juniorsCount: number;
  wallet: number;
  points: number;
  joiningDate: string;
  // The fields below are null when there is no current subscription
  currentSubscriptionId: number | null;
  currentPackageNameEn: string | null;
  currentPackageNameAr: string | null;
  currentSubscriptionEndDate: string | null;
  juniorCapacity: number | null;
  seatsUsed: number | null;
}
```

### Overview

```json
{
  "id": 1,
  "name": "Sara Ali",
  "email": "sara@example.com",
  "image": null,
  "isVerified": true,
  "isActive": true,
  "joiningDate": "2026-12-22T22:15:43",
  "points": 0,
  "usedPoints": 0,
  "projectManagerId": null,
  "projectManagerNameEn": null,
  "projectManagerNameAr": null,
  "juniorsCount": 3,
  "subscriptionsCount": 1,
  "currentSubscription": {
    "id": 1,
    "packageId": 1,
    "packageNameEn": "Basic",
    "packageNameAr": "الأساسية",
    "startDate": "2026-12-22T22:15:44",
    "endDate": "2027-03-31T23:59:59",
    "juniorCapacity": 2,
    "seatsUsed": 1
  }
}
```

```ts
export interface EnablerOverview {
  id: number;
  name: string;
  email: string;
  image: string | null;
  isVerified: boolean;
  isActive: boolean;
  joiningDate: string;
  points: number;
  usedPoints: number;
  projectManagerId: number | null;
  projectManagerNameEn: string | null;
  projectManagerNameAr: string | null;
  juniorsCount: number;
  subscriptionsCount: number;
  currentSubscription: CurrentSubscription | null;
}

export interface CurrentSubscription {
  id: number;
  packageId: number;
  packageNameEn: string;
  packageNameAr: string;
  startDate: string;
  endDate: string;
  juniorCapacity: number;
  seatsUsed: number;
}
```

### Activate or deactivate

```json
{ "reason": "Requested by the enabler" }
```

Returns `true` when it worked. This is **not** the new state.

The request **switches** the current state, so sending it twice undoes it. Never retry it automatically; if the connection drops, load the overview to see the real state. The reason is written to the server log only and isn't returned by any endpoint.

### Dropdown

`GET /api/Enabler/look-ups` returns every enabler at once, without paging:

```json
[
  {
    "id": 1,
    "nameAr": "Sara Ali",
    "nameEn": "Sara Ali"
  },
  {
    "id": 2,
    "nameAr": "Omar Hassan",
    "nameEn": "Omar Hassan"
  }
]
```

```ts
export interface LookupItem {
  id: number;
  nameAr: string;
  nameEn: string;
}
```

## Errors

| Status | When                                                |
| ------ | --------------------------------------------------- |
| 400    | The reason is missing or longer than 500 characters |
| 404    | The enabler doesn't exist                           |
| 422    | Deleting an enabler who has an active subscription  |

## Screens

### List

- **Filters:** search, account status, verified, subscription status, project manager.
- **Columns:** name and email, account status, verified, current plan ("No plan" when null), plan end date, seats (`seatsUsed / juniorCapacity`), juniors, points, joining date.
- **Row actions:** Open, Activate or Deactivate, Delete.

### Enabler page

- **Header:** image, name, email, account status, and an Activate or Deactivate button.
- **Tabs:**

| Tab           | Data                                                                                                            |
| ------------- | --------------------------------------------------------------------------------------------------------------- |
| Overview      | The overview endpoint                                                                                           |
| Subscriptions | `GET /api/admin/package-subscription?EnablerId={id}` ([guide](03-subscriptions.md))                             |
| Juniors       | `GET /api/admin/junior-subscription?EnablerId={id}` ([guide](04-junior-seats.md)): only juniors who have a seat |
| Payments      | `GET /api/admin/payment?EnablerId={id}` ([guide](05-payments.md))                                               |

### Dialogs

- **Deactivate:** "Sara Ali will be signed out and won't be able to log in. The subscription isn't cancelled." A reason is required.
- **Activate:** "Sara Ali will be able to log in again." A reason is required.
- **Delete:** ask for confirmation. On 422, show the message with a link to the current subscription.

## Done when

- [ ] Filters work together and going back keeps them
- [ ] An enabler with no plan shows no errors or empty "0 / 0" seats
- [ ] The page shows the real state after activating or deactivating, and a double click sends one request
- [ ] Deleting an enabler with an active plan explains why it was refused
