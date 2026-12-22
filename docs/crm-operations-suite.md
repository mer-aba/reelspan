# Reel Span CRM and operations suite

## Purpose

The internal workspace is a single operational record for prospects, client organisations, representatives, projects, quotations, invoices, payments and delivery tasks. The public website remains separate in purpose and continues to submit enquiries through the existing Firebase integration.

## Lead intake

Leads are not limited to website automation.

- Website Contact Us and Start a Project forms create an enquiry first. The trusted server endpoint reads the persisted enquiry, then creates or links a lead using the normalised email address.
- Team members can create leads manually from referrals, phone calls, WhatsApp, walk-ins, social media, email, events and other sources.
- The historical enquiry reconciliation action checks up to 300 website enquiries and creates or links leads without intentionally duplicating an already linked enquiry.
- A lead is not automatically a client. A lead is converted only after the opportunity is marked Won and a team member confirms conversion.
- Lead stages: New, Contacted, Qualified, Proposal in progress, Proposal sent, Negotiation, Won, Lost and Nurturing.
- Lead profiles support estimated value, next follow-up date, stage changes and internal notes/activity.

## Client organisation model

A client document represents an organisation or an individual account. Organisation fields include trading name, legal name, organisation type, registration number, tax ID, country, website, billing email and billing address.

Representatives are stored in clients/{clientId}/contacts. A representative can have a job title, department, role, multiple labelled email addresses, multiple phone numbers, preferred channel, primary-contact flag, billing-contact flag and invoice priority.

The role values currently used for invoice routing are:

1. Accounts / Finance
2. Director / authorised signatory
3. Management
4. Procurement
5. Project representative
6. General contact

A designated billing contact takes precedence, followed by the configured invoice priority, role rank and primary-contact flag. Staff can explicitly select another active representative when preparing a document. The organisation remains the billed customer; the representative is captured as the attention / delivery contact. Recipient email is snapshotted on the document so later contact changes do not silently rewrite historical invoices or quotations.

## Projects and tasks

Projects belong to one client organisation. A client can have multiple projects. Project records contain a stable reference, scope, status, priority, target dates, budget and currency. Tasks belong to a project and inherit the client relationship. Task records contain status, priority, due date and assignee UID.

## Quotations

Quotations are stored in the quotations collection and include client organisation, representative snapshot, line items, subtotal, tax amount, total, currency, issue date, validity date, status and internal notes. Statuses are Draft, Sent, Accepted, Declined, Expired and Cancelled.

## Invoices and payments

Invoices are stored in invoices. Each invoice includes:
- The client organisation and billing details.
- The selected representative's name, role and email snapshot.
- Optional related project.
- Itemised descriptions, quantities and unit prices.
- Subtotal, tax amount, total, amount paid and outstanding balance.
- Issue date, due date, currency and status.

Payments are stored under invoices/{invoiceId}/payments. Each payment records amount, method, payment date, transaction reference, notes and a unique receipt reference. The server rejects payments above the outstanding balance and updates invoice status to Partially paid or Paid. This is a manual recording workflow; it does not claim to process money or verify a mobile-money/bank transaction with a provider.

Document references use RSD-QUO-MMYY-001, RSD-INV-MMYY-001 and RSD-REC-MMYY-001, with Firestore counter documents to allocate sequential numbers per period.

## Security

- All administrative APIs verify the existing HTTP-only admin session and server-side role permissions.
- Mutating browser requests check same-origin Origin.
- Firestore Admin SDK bypasses Firestore security rules, so each route must enforce authentication, authorisation, input validation and record ownership/relationship checks itself.
- Public lead creation must only derive values from the already-persisted enquiry document. Do not accept arbitrary lead payloads from the public browser.
- Do not expose service-account credentials or admin SDK operations to client components.

## Current implementation boundaries

This suite provides initial working list/create/status flows for leads, projects, tasks, quotations and invoices, plus manual payment recording. Printable invoice detail pages include the organisation, attention representative, itemisation, balance and payment history. Contact creation, editing and deactivation are present, along with role-aware client related-record counts and dashboard metrics. Before production, complete and verify project/task assignment to named team members, printable quotation/receipt documents and email delivery, quotation-to-project/invoice conversion, overdue automation, stronger duplicate review, pagination and full audit browsing.

## Validation checklist

Run from the project root:

    pnpm install
    pnpm typecheck
    pnpm build

Then test against a Firebase staging project:

1. Add a manual lead from each supported source; verify duplicate email handling.
2. Submit Contact Us and Start a Project enquiries; verify each creates or links one lead.
3. Run historical reconciliation twice; verify the second run does not create duplicates.
4. Convert a Won lead; verify one client and its first representative are created.
5. Add management, accounts and director contacts with distinct email addresses and billing flags.
6. Create an invoice with automatic recipient selection and with a manual representative override.
7. Record partial and final payments; verify balance, payment history and receipt references. Confirm overpayment is rejected.
8. Create multiple projects under one organisation and tasks under each project.
9. Verify role restrictions for owner, administrator, sales, project manager, finance and enquiries accounts.
10. Verify no public endpoint can read or mutate CRM, client, project, task or financial records.
