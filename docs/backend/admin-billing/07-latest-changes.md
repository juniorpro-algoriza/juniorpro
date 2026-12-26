# Latest backend changes (24 December 2026)

What the website needs to change after backend PRs 9266 and 9267. Both are merged into `rename-project-sawiha`. Check with the backend team that they are deployed before you test.

Read [API basics](01-api-basics.md) first for errors, dates and login.

## Summary

| Area                                                                           | What changed                              | Front-end work                            |
| ------------------------------------------------------------------------------ | ----------------------------------------- | ----------------------------------------- |
| [Joining challenges and collaborations](#1-joining-needs-5-completed-missions) | The API now requires 5 completed missions | Show the lock and handle 422              |
| [Seats](#2-seats-are-only-for-collaborations)                                  | Decision: only collaborations need a seat | **Remove the seat check from challenges** |
| [Challenge submission](#3-no-submission-before-the-challenge-starts)           | Refused before the start date             | Disable the form until then               |
| [Mission points](#4-mission-points-are-now-added)                              | `myPoints` now goes up                    | Reload the stats after a mission          |
| [Stripe return](#5-return-from-stripe)                                         | Back no longer sends `sessionId`          | Check both return addresses               |
| [Junior invitation](#6-junior-invitation-link)                                 | New email and link                        | Check the sign-up page                    |
| [Plan duration](#7-plan-duration-must-be-at-least-1)                           | Must be at least 1                        | Validate the admin form                   |

No route or response field was renamed or removed.

## Junior pages

### 1. Joining needs 5 completed missions

These two requests now return **422** when the junior has completed fewer than 5 missions, counted across all their paths:

- `POST /api/junior-challenge/join/{id}`
- `POST /api/junior-collaboration/join-role`

```json
{
  "code": "OPERATION_FAILED",
  "errorMessage": "Complete at least 5 missions to unlock this",
  "referenceCode": null
}
```

Get the count from `missions` in `GET /api/junior-dashboard/stats`. The API counts it the same way.

```ts
const REQUIRED_MISSIONS = 5;
const isUnlocked = stats.missions >= REQUIRED_MISSIONS;
const missionsLeft = Math.max(0, REQUIRED_MISSIONS - stats.missions);
```

- While locked, disable Join and show how many missions are left.
- Still handle the 422, because the count on the page can be old.
- Juniors who joined before this change stay joined.
- Collaborations also have a `requiredMissions` field. The API **doesn't check it**; the limit is always 5. Don't use it for the lock.

### 2. Seats are only for collaborations

| Action                       | Needs a seat | Needs 5 missions |
| ---------------------------- | ------------ | ---------------- |
| Join a path, submit missions | No           | No               |
| Join a challenge             | **No**       | Yes              |
| Join a collaboration role    | Yes          | Yes              |

**Remove the front-end rule that asks for a seat on challenges.** The API has never required one.

For collaborations, the seat is checked first. Without one, `join-role` returns **404** with "This junior is not assigned to an active package". Show that message, not a "page not found" screen.

### 3. No submission before the challenge starts

`PUT /api/junior-challenge/submit` returns **422** with "This challenge has not started yet" until `startDate`. Juniors can still join before that date.

- Before `startDate`, disable the submit form and show when it opens.
- `startDate` is Riyadh time with no time zone. `new Date(startDate)` reads it as the browser's local time, so add the offset when you compare:

```ts
// startDate: "2026-12-28T09:00:00", Riyadh is UTC+3 all year
const hasStarted = Date.now() >= new Date(`${startDate}+03:00`).getTime();
```

### 4. Mission points are now added

`POST /api/junior-learning-path/submit-mission` now adds the mission's `points` to the junior. Before, only XP went up.

- After a successful submit, reload `GET /api/junior-dashboard/stats` to update `myPoints`, `totalXp` and `missions`.
- Don't add the points yourself on the page.
- Missions completed before this change don't get points, so `myPoints` can be lower than the sum of completed missions. That isn't a page bug.
- Challenge prizes and collaborations **still don't add points**, only XP. Don't show a "points earned" message for them.

## Enabler pages

### 5. Return from Stripe

| The enabler            | Lands on                                                        |
| ---------------------- | --------------------------------------------------------------- |
| Paid                   | `/contributor/subscription?modal=PaymentModal&sessionId=cs_...` |
| Pressed Back on Stripe | `/contributor/subscription`                                     |

- With a `sessionId`, call `POST /api/payments/confirm` as before.
- Without one, show the plans page. Don't open the payment modal and don't call the API.
- Both now use `https://www.sawiha.com`. The backend can set a different address for each environment, so ask the backend team before you test payments elsewhere.

Stripe's page now shows the plan's name instead of "Package #3".

Buying or upgrading returns **422** with "The plan duration must be at least 1" if the plan has no valid duration. Show the message. Full flow: [Enabler checkout](06-enabler-checkout.md).

### 6. Junior invitation link

Juniors now get a designed email. Its button opens:

```
/auth/sign-up?invited=true&invitationId=<guid>&signup=junior
```

`invited=true` is new. `invitationId` and `signup=junior` were already there.

- Open the junior sign-up form and send `invitationId` in `POST /api/junior/sign-up`. Without it, the junior isn't linked to the enabler.
- An unknown or already used invitation returns 400, and `errorMessage` is empty. Show your own text, for example "This invitation is no longer valid."
- Invitations don't expire. Don't show an expiry date.
- **Check the password before sending.** It needs at least 8 characters, with an uppercase letter, a lowercase letter, a digit and a symbol. If the API rejects the password, it returns 400 with the reason in `errorMessage`. Keep the form open with `invitationId`, so the junior can try again with the same link. This retry needs a backend fix that came after PRs 9266 and 9267; until it is deployed, a rejected password uses up the invitation.
- `POST /api/Enabler/invite-junior` returns `true` even if the email could not be sent. Say "Invitation created", not "Email delivered".

## Admin pages

### 7. Plan duration must be at least 1

`POST /api/admin/package` and `PUT /api/admin/package` return **400** with "The plan duration must be at least 1" when `duration` is below 1 or `durationType` isn't a known value.

```ts
export enum DurationType {
  Daily = 1,
  Weekly = 2,
  Monthly = 3,
  Annual = 4,
}
```

- Make both fields required, with a minimum of 1 and whole numbers only.
- **Always send both when editing a plan.** `PUT` replaces the whole plan, so a missing `duration` is read as 0 and refused.
- On deployment, existing plans with duration 0 become 1. Pending and active subscriptions get a corrected `endDate`, so dates on the page can change.

## Messages that now have text

These errors used to return an internal key such as `RoleSeatsIsCompleted`. They now follow `Accept-Language`, so show `errorMessage` and remove any workaround. All of them are **422**.

| Request                  | English                                      | Arabic                                |
| ------------------------ | -------------------------------------------- | ------------------------------------- |
| Join a challenge         | The registration deadline has passed         | انتهى موعد التسجيل                    |
| Join a challenge or role | You have already joined or requested to join | لقد انضممت أو أرسلت طلب انضمام بالفعل |
| Join a role              | All seats for this role are taken            | اكتملت جميع المقاعد لهذا الدور        |
| Join a path              | You have already joined this learning path   | لقد انضممت إلى هذا المسار بالفعل      |
| Join a path              | This learning path has no missions yet       | لا يحتوي هذا المسار على مهام بعد      |

The new messages in this change:

| English                                     | Arabic                                |
| ------------------------------------------- | ------------------------------------- |
| Complete at least 5 missions to unlock this | أكمل 5 مهام على الأقل لفتح هذه الميزة |
| This challenge has not started yet          | لم يبدأ هذا التحدي بعد                |
| The plan duration must be at least 1        | يجب ألا تقل مدة الباقة عن 1           |

## Done when

- [ ] A junior with 4 completed missions sees the lock on challenges and collaborations, and how many are left
- [ ] A junior with 5 completed missions and **no seat** can join a challenge
- [ ] The same junior sees the seat message when joining a collaboration role
- [ ] The challenge submit form is disabled before `startDate`, whatever the browser's time zone
- [ ] `myPoints` goes up after a mission without refreshing the page
- [ ] Paying opens the payment result; pressing Back on Stripe shows the plans page with no error
- [ ] The plan form refuses 0, and editing a plan keeps its duration
- [ ] The invitation link opens junior sign-up, and the new junior appears under the enabler
- [ ] A weak password on the invited sign-up form is stopped before the request is sent
- [ ] After a rejected sign-up, the junior can correct the form and use the same invitation
- [ ] 422 messages appear in Arabic when the site is in Arabic
