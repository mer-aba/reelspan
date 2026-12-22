# Project workspaces

The project workspace extends the existing Firestore-backed Projects and Tasks modules.

## Data model

- `projects/{projectId}`: project scope, client reference, manager, dates, status, priority and budget.
- `projects/{projectId}/milestones/{milestoneId}`: planned delivery phases with title, description, due date and status.
- `projects/{projectId}/notes/{noteId}`: internal project notes with actor attribution and server timestamps.
- `tasks/{taskId}`: deliverables remain the existing task records and are linked through `projectId`. They continue to appear in the central Tasks module.
- `adminActivity/{activityId}`: audit events for project, milestone, task and note changes. Project-linked events include `projectId`.

## Progress

Milestone progress is the percentage of milestones marked completed. Deliverable progress is shown separately as the percentage of project tasks marked completed. The two figures are intentionally not combined.

## Access and validation

All project workspace endpoints require an authenticated admin session and the existing `projects` section permission. Mutations verify the request origin, validate identifiers and field lengths, and write audit events using the Admin SDK. Project manager and task assignee changes continue to use the existing team permission checks.

## Compatibility

The implementation does not migrate or delete project or task documents. Existing tasks remain in the `tasks` collection and are surfaced as project deliverables. Milestones and notes are additive subcollections under each project.
