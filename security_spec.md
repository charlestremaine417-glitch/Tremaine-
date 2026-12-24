# Shibuya Shenanigans Security Specification

## 1. Data Invariants
1. **Strict Ownership (`/users/{userId}`):** Only the authenticated owner (`request.auth.uid == userId` with `email_verified == true` for writes) may read, create, update, or delete their save document.
2. **Master Gate Subcollection (`/users/{userId}/customFighters/{fighterId}`):** Access requires matching `request.auth.uid == userId` AND the parent `/users/{userId}` document must exist.
3. **Zero-PII Public Leaderboard (`/leaderboard/{userId}`):** Contains ONLY gaming nickname, numeric stats, title label/color, and favorite fighter ID (never email/UID secrets). Readable by signed-in or guest viewers with bounded queries; writable ONLY by the owning verified user (`request.auth.uid == userId`).
4. **Temporal & Immutability Integrity:** `ownerId` and `createdAt` are immutable after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Strict Key & Boundary Validation:** Every create uses `hasAll()` + `hasOnly()`; every update uses `affectedKeys().hasOnly()`. Every string has `.size()` bounds; numeric stats have sane min/max ranges.

## 2. Dirty Dozen Attack Payloads (All Must Be Denied)
1. **Cross-user save read:** User B reads `/users/userA`.
2. **Cross-user save write:** User B updates `/users/userA` with inflated `winsCount`.
3. **Identity spoof on create:** User A creates `/users/userA` with `ownerId: "userB"`.
4. **Shadow/ghost field injection:** User A creates `/users/userA` with `isAdmin: true`.
5. **Unverified email write:** Unverified account writes `/leaderboard/userU`.
6. **Leaderboard impersonation:** User B updates `/leaderboard/userA`.
7. **ID poisoning:** User A creates `/users/userA/customFighters/` with a 200-char junk ID.
8. **Forged timestamp on create:** User A creates `/leaderboard/userA` with `createdAt` set to a client past date.
9. **Immutable owner mutation:** User A updates `/users/userA` changing `ownerId`.
10. **Negative / poisoned stat:** User A updates `/leaderboard/userA` with `winsCount: 999999999`.
11. **PII / oversized nickname:** User A updates `/leaderboard/userA` with a 500-char `displayName`.
12. **Orphan custom fighter create:** User A creates `/users/userA/customFighters/f1` before `/users/userA` exists.
