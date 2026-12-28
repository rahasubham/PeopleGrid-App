# Security Specification & Data Invariants — HR Operations Suite

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every HR entity (`jobs`, `candidates`, `employees`, `leaves`, `policies`, `templates`, `activityLogs`, `pendingInvites`) lives under `/workspaces/{workspaceId}` and requires `exists(/workspaces/{workspaceId}/members/{request.auth.uid})`.
2. **PII Isolation**: Personal email, phone, and appearance preferences live in `/users/{userId}/private/profile`, strictly readable and writable only by `request.auth.uid == userId`. Workspace member docs store only `displayName` and `role` (never personal email).
3. **Immutable Ownership & Timestamps**: `ownerId`, `createdBy`, `uid`, `workspaceId`, and `createdAt` cannot be modified after creation. All `createdAt` / `updatedAt` / `joinedAt` fields must equal `request.time`.
4. **Role Escalation Prevention**: Workspace creation locks `plan == 'starter'` and `seatsLimit == 10`. Non-platform-admin workspace admins cannot alter `plan` or `seatsLimit`. Only workspace owners can update member roles (and cannot downgrade themselves or promote someone else to `owner`).
5. **Terminal Leave State Lock**: Leave requests can transition only from `Pending` to `Approved` or `Rejected`, stamping `decidedBy == request.auth.uid`. Once decided, a leave request cannot be modified again.
6. **Atomic Creation**: Creating a workspace requires `existsAfter` of the owner's member document in the same batch; creating the owner member doc requires `getAfter` of the workspace doc with matching `ownerId`.
7. **Append-Only Audit Trail**: `activityLogs` allow `create` with `actorId == request.auth.uid` and forbid all `update` and `delete`.
8. **Size & Shape Enforcement**: Every string has an explicit max length, every ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every array is bounded (`<= 20`), and every create/update enforces `hasAll` / `hasOnly` / `affectedKeys().hasOnly(...)`.

## 2. The Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read**: `GET /workspaces/ws1/employees/e1` with `auth == null` -> DENIED.
2. **Cross-tenant read**: Signed-in user not in `ws1/members` reads `GET /workspaces/ws1/employees/e1` -> DENIED.
3. **Shadow field injection**: `CREATE /workspaces/ws1/jobs/j1` with extra field `isAdmin: true` -> DENIED (`hasOnly`).
4. **Self-assigned plan upgrade**: Workspace owner runs `UPDATE /workspaces/ws1` changing `plan: 'enterprise', seatsLimit: 500` -> DENIED.
5. **Self-assigned owner escalation**: Workspace member runs `UPDATE /workspaces/ws1/members/{self}` changing `role: 'owner'` -> DENIED.
6. **Unverified email write**: User with `email_verified: false` runs `CREATE /workspaces/ws1/jobs/j1` -> DENIED.
7. **PII blanket read**: User B runs `GET /users/userA/private/profile` -> DENIED.
8. **ID poisoning**: `CREATE /workspaces/ws1/jobs/` with 200-char ID or invalid chars -> DENIED (`isValidId`).
9. **Spoofed timestamp**: `CREATE /workspaces/ws1/policies/p1` with client-chosen `createdAt` in the past -> DENIED (`== request.time`).
10. **Leave re-open / tamper**: Member runs `UPDATE /workspaces/ws1/leaves/l1` on an `Approved` leave back to `Pending` -> DENIED.
11. **Audit log deletion**: Workspace owner runs `DELETE /workspaces/ws1/activityLogs/log1` -> DENIED.
12. **Blanket invite scraping**: User runs `LIST /invites` without matching `email == request.auth.token.email.lower()` -> DENIED.
