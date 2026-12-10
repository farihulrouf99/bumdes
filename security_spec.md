# Security Specification — BUMDes Tirta Desa

## 1. Data Invariants
1. **Super Admin & Staff Role Separation**: Only verified Google admin (`farihulrouf99@gmail.com` with `email_verified == true`) or users in `/admins/{uid}` with `role == 'admin'` may manage `/admins`, edit `/settings/bumdes`, or delete records. Both `'admin'` and `'operator'` staff in `/admins/{uid}` may read/create/update `/customers` and `/readings`, with `recordedByUid` and `recordedByName` tracking the acting officer.
2. **Relational Integrity**: A `WaterReading` document in `/readings/{readingId}` cannot be created unless its `customerId` references an existing document in `/customers/{customerId}`.
3. **Billing Math Integrity**: `meterEnd >= meterStart`, `usageM3 == meterEnd - meterStart`, and `totalAmount == usageAmount + abonemenFee`. In flat mode (`tieredPricing` omitted or `false`), `usageAmount == usageM3 * ratePerM3`. In 3-tier progressive mode (`tieredPricing == true`), `tier1UsageM3 + tier2UsageM3 + tier3UsageM3 == usageM3`, `tier2UsageM3` only accrues once `tier1UsageM3 == tier1MaxM3`, `tier3UsageM3` only accrues once both lower tiers are full, and `usageAmount == tier1UsageM3 * ratePerM3 + tier2UsageM3 * ratePerM3Tier2 + tier3UsageM3 * ratePerM3Tier3`.
4. **PII Isolation**: `/customers` and `/readings` contain resident names, dusun/RT/RW, phone numbers, and linked emails. Non-staff verified users may only `get` or `list` documents where `resource.data.linkedUid == request.auth.uid` or `resource.data.linkedEmail == request.auth.token.email`. Unauthenticated reads and blanket signed-in reads are strictly denied.
5. **Resident Tiered Update & Terminal State Lock**: A verified resident linked to an `unpaid` bill may only submit a payment confirmation (`status: 'pending_verification'`, `paymentMethod`, `paymentNote`, `updatedAt`). Once a bill reaches `paid`, non-staff users can never modify it.
6. **Temporal & Identity Integrity**: `createdAt == request.time` on creation, `createdAt` and `createdByUid` are immutable on update, and `updatedAt == request.time` on update.

## 2. "Dirty Dozen" Adversarial Payloads
1. **Unverified Admin Spoof**: `email: 'farihulrouf99@gmail.com'`, `email_verified: false` attempting `read`/`write` on `/customers`. -> DENIED.
2. **Shadow Field Injection**: Admin creating a customer with an extra unexpected key `{ ..., isAdmin: true }`. -> DENIED (`keys().hasOnly(...)`).
3. **ID Poisoning**: Creating `/customers/` with a 200-char ID or invalid characters (`../hack`). -> DENIED (`isValidId`).
4. **Orphaned WaterReading**: Creating `/readings/r1` referencing nonexistent `customerId: "nonexistent_cust"`. -> DENIED (`exists(...)`).
5. **Negative Meter / Tampered Math**: Creating `/readings/r1` with `meterEnd < meterStart` or `totalAmount: 0` when `usageM3 > 0`. -> DENIED.
6. **Resident Reading Another Resident's Bill**: Signed-in verified resident A querying `/readings` without matching `linkedEmail` / `linkedUid`. -> DENIED (`allow list` & `allow get`).
7. **Resident Self-Marking Bill as Paid**: Resident updating `/readings/r1` with `status: 'paid'`. -> DENIED (`status == 'pending_verification'` only for Tier 2).
8. **Resident Editing Meter or Amount**: Resident updating `totalAmount` or `meterEnd` in `/readings/r1`. -> DENIED (`affectedKeys().hasOnly(['status', 'paymentMethod', 'paymentNote', 'updatedAt'])`).
9. **Terminal State Bypass**: Resident updating a bill whose `existing().status == 'paid'` back to `'pending_verification'`. -> DENIED.
10. **Client Timestamp Spoofing**: Creating a document with backdated `createdAt` instead of `request.time`. -> DENIED.
11. **Self-Assigned Admin Escalation**: Non-admin user creating `/admins/{ownUid}`. -> DENIED.
12. **Blanket Settings List Scraping**: Non-admin calling `list` on `/settings`. -> DENIED (`allow list: if false`).
