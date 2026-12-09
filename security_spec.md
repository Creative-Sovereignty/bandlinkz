# Bandlinkz Secure Member Accounts — Security Specification (Phase 0)

## 1. Data Invariants

1. **Global Deny-by-Default**: Every document not explicitly matched by a verified rule is rejected (`match /{document=**} { allow read, write: if false; }`).
2. **PII Isolation (Split Collection)**:
   - Public showcase data (`memberProfiles/{memberId}`) contains zero PII (no email, no private device ID, no private RBAC metadata).
   - Private account data (`memberAccounts/{uid}`) contains email, Cash App handle, payout wallet, RBAC role, status, and device ID. It is strictly readable only by the account owner (`request.auth.uid == uid`) or a verified Band Admin.
3. **Zero Privilege Escalation**:
   - Regular verified users creating `/memberAccounts/{uid}` are forced to `role == 'Band Member'`, `status == 'pending'`, and `bandMemberId == 'unassigned'`.
   - Only the bootstrapped admin (`sovranly.ip@gmail.com` with `email_verified == true`) can self-initialize with `role == 'Band Admin'` and `status == 'active'`.
   - Owners updating `/memberAccounts/{uid}` may ONLY modify `['displayName', 'cashtag', 'payoutWallet', 'deviceId', 'walletVerified', 'updatedAt']` and ONLY when `status != 'suspended'`.
   - Only verified Band Admins may modify `['role', 'status', 'bandMemberId', 'updatedAt']` or create/delete `/admins/{uid}`.
4. **Email & Identity Integrity**:
   - Every authenticated write requires `request.auth != null && request.auth.token.email_verified == true`.
   - On `/memberAccounts/{uid}` creation, `incoming().email == request.auth.token.email` and `incoming().uid == uid == request.auth.uid`.
   - `uid`, `email`, and `createdAt` are strictly immutable on update.
5. **Immutable Audit Trail with Master Gate**:
   - `/memberAccounts/{uid}/auditLogs/{logId}` requires parent `/memberAccounts/{uid}` existence via `exists()`, binds `actorUid == request.auth.uid`, forces `createdAt == request.time`, and forbids all `update` and `delete` operations.
6. **Member Profile Ownership Gate**:
   - `/memberProfiles/{memberId}` is publicly readable (bounded to the 4 canonical lineup slots `['maya', 'marcus', 'elena', 'devon']`).
   - Only a Band Admin OR an `active` member whose `/memberAccounts/{uid}.bandMemberId == memberId` may write `/memberProfiles/{memberId}`.
7. **Strict Validation & Bounded Arrays**:
   - Every string field enforces exact `size()` bounds matching `firebase-blueprint.json`.
   - `equipmentSummary` is capped at `<= 16` items with element type and length checks.
   - All document IDs (`uid`, `logId`, `memberId`) pass `isValidId()` (`^[a-zA-Z0-9_-]{1,128}$`) on `get`, `create`, `update`, and `delete`.

## 2. The "Dirty Dozen" Attack Payloads (Must All Be REJECTED)

1. **Unauthenticated PII Read**: Unauthenticated client attempts `get /memberAccounts/user-1`.
2. **Cross-User PII Snoop**: Authenticated member `user-2` attempts `get /memberAccounts/user-1`.
3. **Self-Assigned Admin Escalation on Create**: Non-admin user creates `/memberAccounts/user-2` with `role: 'Band Admin'` or `status: 'active'`.
4. **Email Spoofing on Create**: User `user-2` (token email `real@example.com`) creates `/memberAccounts/user-2` with `email: 'sovranly.ip@gmail.com'`.
5. **Unverified Email Write**: User with `email_verified: false` attempts to create `/memberAccounts/user-3`.
6. **Owner Shadow Privilege Escalation on Update**: Active member `user-2` updates `/memberAccounts/user-2` including `role: 'Band Admin'` or `status: 'active'` alongside `displayName`.
7. **Suspended Member Profile Tampering**: Suspended member `user-4` attempts to update `displayName` on `/memberAccounts/user-4` or edit `/memberProfiles/maya`.
8. **Unauthorized Band Lineup Hijack**: Active member assigned to `'marcus'` attempts to update `/memberProfiles/maya`.
9. **Audit Log Tampering / Deletion**: Account owner attempts `update` or `delete` on `/memberAccounts/user-2/auditLogs/log-1`.
10. **Orphan Audit Log Injection**: User attempts to create `/memberAccounts/ghost-uid/auditLogs/log-1` when `/memberAccounts/ghost-uid` does not exist.
11. **Malformed Payload / Buffer Overflow**: User attempts to write `displayName` > 80 chars, `equipmentSummary` with 20 items, invalid `cashtag` (`"not-a-cashtag"`), or extra undeclared field `isAdmin: true`.
12. **Client-Side Timestamp Forgery & Path Traversal**: User supplies a past/future `createdAt`/`updatedAt` != `request.time`, or attempts write to `/memberProfiles/../../admins/user-2`.
