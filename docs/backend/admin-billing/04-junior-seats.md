# Junior seats

A subscription has a fixed number of seats. Admins can give a seat to one of the enabler's juniors or free it. Put this on the subscription page. Read [API basics](01-api-basics.md) first.

## Endpoints

| Action                     | Request                                                                |
| -------------------------- | ---------------------------------------------------------------------- |
| List seats                 | `GET /api/admin/junior-subscription`                                   |
| Seat count                 | `GET /api/admin/junior-subscription/capacity/{subscriptionId}`         |
| Juniors who can get a seat | `GET /api/admin/junior-subscription/eligible-juniors/{subscriptionId}` |
| Give a seat                | `POST /api/admin/junior-subscription`                                  |
| Free a seat                | `DELETE /api/admin/junior-subscription/{id}`                           |

### List seats

`SearchText` matches the junior's name or email and the enabler's name.

| Filter                                    | Type    | Meaning                                  |
| ----------------------------------------- | ------- | ---------------------------------------- |
| `SubscriptionId`, `EnablerId`, `JuniorId` | number  |                                          |
| `IncludeRemoved`                          | boolean | Also return freed seats. Default `false` |

```json
{
  "pageNumber": 1,
  "pageSize": 10,
  "pg_total": 2,
  "data": [
    {
      "id": 2,
      "subscriptionId": 1,
      "subscriptionStatus": 2,
      "packageNameEn": "Basic",
      "packageNameAr": "الأساسية",
      "enablerId": 1,
      "enablerName": "Sara Ali",
      "juniorId": 1,
      "juniorName": "Lina Ali",
      "juniorEmail": "lina@example.com",
      "assignedDate": "2026-12-22T22:15:44",
      "assignedById": "<admin user id>",
      "assignedByName": "Admin User",
      "assignReason": "Requested by the enabler",
      "isRemoved": true,
      "removedDate": "2026-12-22T22:15:44",
      "removedById": "<admin user id>",
      "removedByName": "Admin User"
    },
    {
      "id": 1,
      "subscriptionId": 1,
      "subscriptionStatus": 2,
      "packageNameEn": "Basic",
      "packageNameAr": "الأساسية",
      "enablerId": 1,
      "enablerName": "Sara Ali",
      "juniorId": 3,
      "juniorName": "Huda Ali",
      "juniorEmail": "huda@example.com",
      "assignedDate": "2026-12-22T22:15:44",
      "assignedById": "<admin user id>",
      "assignedByName": "Admin User",
      "assignReason": "Requested by the enabler",
      "isRemoved": false,
      "removedDate": null,
      "removedById": null,
      "removedByName": null
    }
  ]
}
```

```ts
export interface SeatRow {
  id: number; // use this id to free the seat
  subscriptionId: number;
  subscriptionStatus: SubscriptionStatus;
  packageNameEn: string;
  packageNameAr: string;
  enablerId: number;
  enablerName: string;
  juniorId: number;
  juniorName: string;
  juniorEmail: string;
  assignedDate: string;
  assignedById: string | null; // null on old seats
  assignedByName: string | null;
  assignReason: string | null;
  isRemoved: boolean;
  removedDate: string | null;
  removedById: string | null;
  removedByName: string | null;
}
```

### Seat count

```json
{
  "capacity": 2,
  "used": 2,
  "remaining": 0
}
```

```ts
export interface SeatCapacity {
  capacity: number;
  used: number;
  remaining: number;
}
```

### Juniors who can get a seat

Returns the enabler's accepted juniors who don't have a seat in this subscription yet, as `LookupItem[]` (see [Enablers](02-enablers.md#dropdown)). It isn't paged, so search on the page.

```json
[
  {
    "id": 3,
    "nameAr": "Huda Ali",
    "nameEn": "Huda Ali"
  },
  {
    "id": 1,
    "nameAr": "Lina Ali",
    "nameEn": "Lina Ali"
  },
  {
    "id": 2,
    "nameAr": "Yousef Ali",
    "nameEn": "Yousef Ali"
  }
]
```

The list doesn't check for free seats or for the subscription's status. Check those yourself (see below).

### Give a seat

```json
{ "subscriptionId": 1, "juniorId": 3, "reason": "Requested by the enabler" }
```

Returns `true`.

### Free a seat

`{id}` is the **seat id**: `id` in the seat list, or `assignmentId` in the subscription details. It is not the junior's id. There is no body and no reason. Returns `true`.

## Errors

| Status | When                                                                                                         |
| ------ | ------------------------------------------------------------------------------------------------------------ |
| 400    | A field is missing, or the reason is too long                                                                |
| 404    | The subscription or seat doesn't exist, the seat was already freed, or the junior belongs to another enabler |
| 409    | The junior already has a seat in this subscription                                                           |
| 422    | All seats are used, the enabler hasn't accepted the junior, or the subscription isn't active                 |

Example (409):

```json
{
  "code": "OPERATION_FAILED",
  "errorMessage": "This junior is already assigned to the subscription",
  "referenceCode": null
}
```

## Screen

- **Seat bar:** "2 of 5 seats used", from the seat count.
- **Table:** junior, email, assigned date, assigned by, reason, and a "Free seat" button. Show "Unknown" when `assignedByName` is null.
- **"Show freed seats" switch:** sets `IncludeRemoved=true`. Show freed rows in grey with who freed them and when, without a button.
- **"Give a seat" button:** only when the subscription is Active. Disable it when `remaining` is 0, with the text "All seats are used".
- **Give a seat dialog:** junior picker with search, and a reason. If the picker is empty, show "No accepted juniors without a seat".
- **Free seat dialog:** "Lina Ali will lose the features of this plan." Ask for confirmation.
- When the subscription isn't Active, the table is read-only: its seats are history.

After each action, reload the table, the seat count and the junior picker.

## Done when

- [ ] The seat bar is right after giving and freeing a seat
- [ ] Freeing uses the seat id, not the junior id
- [ ] Ended subscriptions have no seat buttons
- [ ] If another admin takes the last seat first, the message appears and the seat count updates
