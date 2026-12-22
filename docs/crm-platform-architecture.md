# Reel Span CRM platform

## Product model

The CRM is the relationship system of record for Reel Span Digital. It must connect the first website enquiry through qualification, onboarding, delivery, billing, retention, and future work.

### Relationship hierarchy

- **Organisation** is the account-level record. It can represent a company, institution, congregation, individual, or other customer. An organisation can have many contacts and many projects.
- **Contact** is a person associated with an organisation. A contact can have multiple email addresses and telephone numbers, each with a label and primary flag. Store role/department, preferred channel, and contact notes where useful.
- **Lead** is a potential commercial relationship. It has a pipeline stage, source, service interest, estimated value, owner, next follow-up, and a history of activity.
- **Client** is an organisation/account with a confirmed engagement. A client can be in onboarding, active, or inactive relationship status.
- **Enquiry** is the immutable-ish original inbound submission. It remains the source record and is linked to the lead and, after conversion, the client.
- **Project** belongs to the client organisation, not an individual contact. It can identify a primary contact and additional project contacts.
- **Quotation, invoice, payment, task, document, and activity** records reference the client and, where relevant, the project and contact.

An individual without an organisation is represented as a client account with an empty organisation name. Do not force a company field.

## Lead lifecycle

Recommended pipeline stages:

1. New
2. Contacted
3. Qualified
4. Proposal in progress
5. Proposal sent
6. Negotiation
7. Won
8. Lost
9. Nurturing

A website Contact Us or Start a Project submission should create an enquiry and a linked lead. Start a Project leads should retain the service, objective, budget, timeline, and project description as qualification context. Contact Us leads should retain topic and message. Do not create an active client merely because someone submitted a form.

A lead is converted to a client only after Reel Span confirms the commercial relationship (for example, accepted proposal, agreement, or an explicit manual decision). The conversion must be idempotent and preserve the original enquiry, lead, and activity history. A newly converted client starts in Onboarding.

Lost leads require a reason. Nurturing leads should have a next follow-up date. Pipeline changes and assignments must create attributable activity events.

## Contact data model

Use a contacts subcollection under each client:

`clients/{clientId}/contacts/{contactId}`

Each contact contains:
- `name`, `jobTitle`, `department`
- `emails: [{ id, label, value, isPrimary }]`
- `phones: [{ id, label, value, isPrimary, whatsapp? }]`
- `preferredChannel`
- `notes`, `isPrimaryContact`, `isActive`
- `createdAt`, `updatedAt`, `createdBy`, `updatedBy`

Keep a legacy primary contact snapshot on the client document during migration so existing clients and the current directory continue to work. New writes should update the contact record and the primary-contact snapshot in a single transaction. Normalise email values to lowercase and telephone values conservatively; do not assume every country uses the same phone format.

## Suggested Firestore collections

- `enquiries/{enquiryId}` — original public submissions, with `leadId`, `leadReference`, `clientId`, and `clientReference` links.
- `leads/{leadId}` — prospect pipeline and qualification data, with `sourceEnquiryIds` to preserve repeat enquiries.
- `clients/{clientId}` — organisation/account and relationship-level information.
- `clients/{clientId}/contacts/{contactId}` — multiple people and their contact methods.
- `clients/{clientId}/activities/{activityId}` — relationship timeline entries.
- `clients/{clientId}/tasks/{taskId}` — follow-ups and client actions.
- `projects/{projectId}` — projects linked by `clientId`, with optional `primaryContactId`.
- `quotations/{quotationId}`, `invoices/{invoiceId}`, `payments/{paymentId}`, `documents/{documentId}` — financial and document records linked to clients/projects.
- `adminActivity/{activityId}` — central audit events for security-sensitive and cross-module changes.

The subcollections are canonical for client-specific contacts, activities, and tasks. The global admin activity collection remains the audit trail. Avoid storing duplicate mutable copies of the same project or financial record under a client.

## Duplicate handling

- Match normalised email and telephone values across lead contacts and client contacts.
- Do not silently merge organisations based on a shared email domain; multiple organisations can use the same provider or domain.
- When a repeat enquiry matches an existing lead, append the enquiry ID to that lead and record an activity instead of creating another lead.
- When a lead matches an existing client, link the lead/enquiry to the client and require an explicit conversion/merge action. Never overwrite the client's contact list with one new enquiry contact.
- Provide a manual duplicate review path for ambiguous matches.

## CRM workspace

The intended workspace includes:
- CRM overview: lead pipeline, overdue follow-ups, recent enquiries, client onboarding, and recent activity.
- Leads: searchable pipeline, source, owner, estimated value, next action, stage, lost reason, and conversion.
- Clients: organisation directory, multiple contacts, projects, relationship status, and linked records.
- Enquiries: original inbound submissions and their linked lead/client.
- Follow-ups: due and overdue tasks across leads and clients.
- Activity: attributable timeline and audit events.

## Security and operational requirements

- Every server endpoint verifies the admin session and module permission. Firebase Admin SDK bypasses Firestore rules.
- Public visitors must never read or write leads, clients, contacts, tasks, activities, or audit collections.
- Public enquiry-to-lead automation must validate the same-origin request, re-read the already-created enquiry on the server, and be idempotent. It must not trust submitted lead fields from the browser.
- Keep the existing public enquiry validation and create-only Firestore rules. Add abuse protection/rate limiting and Firebase App Check as a hardening task.
- Use Firestore transactions for lead creation/linking, lead-to-client conversion, primary-contact changes, and status transitions.
- Use server timestamps and actor IDs for all internal changes.
- Add pagination; do not rely on unbounded collection reads.
- Use explicit schema validation and field length limits on all API inputs.

## Delivery sequence

1. Expand the current client account model and add multiple contacts without breaking existing client records.
2. Add lead pipeline and idempotent automatic lead creation from website enquiries.
3. Add lead-to-client conversion with history preservation and duplicate review.
4. Add client relationship timeline and follow-up tasks.
5. Link projects, quotations, invoices, payments, and documents to the client account as those modules become live.
6. Add reporting, imports/exports, and advanced automation after core workflows are stable.

This sequence prioritises a reliable source of truth over a broad UI that appears connected but stores disconnected or duplicated data.


## Operations subdomain

The internal workspace is served from `operations.reelspandigital.ltd` while the public website remains on `reelspandigital.ltd`. Both hostnames use the same Next.js application and deployment. `proxy.ts` redirects the operations hostname root (`/`) to the existing protected `/admin` route. Existing `/admin/*` links and `/api/admin/*` endpoints continue to work unchanged.

Deployment checklist:
1. Add `operations.reelspandigital.ltd` as an additional custom domain on the same hosting project that serves `reelspandigital.ltd`.
2. In Cloudflare DNS, create the exact CNAME/target record requested by the hosting provider. Do not guess the target; it depends on the selected host. If the provider requires DNS verification, add its TXT record too.
3. Set `OPERATIONS_HOSTNAME=operations.reelspandigital.ltd` in the deployment environment and redeploy.
4. Confirm HTTPS is active for the operations hostname before team sign-in.
5. Test login, refresh, API requests, and sign-out on the operations hostname. The existing HTTP-only session cookie is host-only and will be issued for the operations hostname; it is not shared with unrelated subdomains.
6. Keep Firebase authorized domains and any configured email action/continue URLs aligned with the deployed hostnames where Firebase requires them.

Do not publish the operations hostname in the public navigation. Access remains protected by the existing Firebase session, verified company email, active custom claim, and server-side module permissions. DNS alone does not provide security.

## Implemented in the CRM platform branch

- The operations hostname root redirects to `/admin`.
- A role-protected Leads module lists leads, filters by stage, and records stage changes.
- Public website submissions call a same-origin server endpoint after the enquiry document is persisted. The server re-reads the enquiry and creates or links a lead transactionally. The browser cannot supply arbitrary lead fields to the lead collection.
- Repeated submissions from the same normalised email are linked to an existing lead rather than creating another lead.
- Lead stages include new, contacted, qualified, proposal in progress, proposal sent, negotiation, won, lost, and nurturing. A lost reason is required when marking a lead lost.

The client contact subcollection, richer lead detail/assignment/follow-up controls, lead-to-client conversion, and links to project/finance records remain subsequent implementation work. This sequence prioritises a reliable source of truth over a broad UI that appears connected but stores disconnected or duplicated data.
