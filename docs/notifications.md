# In-app notifications

## Data model

Notifications are stored in `adminNotifications/{notificationId}` with a recipient UID, event type, short title/message, safe internal href, source reference, nullable `readAt`, creation timestamp and deterministic deduplication key. IDs are SHA-256-derived from the deduplication key, so retries do not create duplicate notifications.

The collection is server-only. All reads and mutations pass through authenticated API routes and are scoped to the current session UID. The API never accepts a recipient UID from the client.

## Event notifications

- Task creation and reassignment notify the assigned team member.
- CRM follow-up date changes notify the lead owner.
- Milestone creation and changes notify the project manager.

## Scheduled reminders

The protected `/api/admin/notifications/reminders` endpoint scans due and overdue tasks, milestones and CRM follow-ups. The hosting scheduler invokes it daily. The endpoint requires an exact `Bearer CRON_SECRET` match and uses deterministic reminder keys. Task reminders go to the assignee (or creator fallback), milestone reminders go to the project manager, and lead follow-ups go to the lead owner.

For Cloudflare Workers, the custom Worker scheduled handler invokes the Next.js route internally and injects the Worker secret. The schedule is UTC 06:00 (09:00 East Africa Time). The endpoint remains independently protected; do not expose or commit the secret. For local/manual testing, set `CRON_SECRET` in the local environment and send the matching Bearer token.

Deploy the notification history composite index using `firebase deploy --only firestore:indexes` after confirming the Firebase project target.

## Operational notes

- The bell refreshes unread state on open and polls once per minute.
- Notification history is available at `/admin/notifications`.
- No email, SMS or WhatsApp delivery is performed.
- Firestore rules deny direct client access; the server uses Firebase Admin after validating the signed admin session.
- Reminder generation is bounded to 500 records per source per run. Monitor scanned counts and consider pagination/batching as data volume grows.
