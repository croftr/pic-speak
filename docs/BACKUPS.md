# Backups & Disaster Recovery (AWS S3)

Automated daily backups copy both **Postgres** (boards, cards, likes, comments, settings) and **Vercel Blob** (card images and audio recordings) to a private AWS S3 bucket.

## Architecture Overview

A GitHub Actions workflow (`.github/workflows/backup.yml`) runs **daily at 03:00 UTC** (and can be triggered manually anytime from the Actions tab):

1. **Postgres job (`backup-postgres`)**
   - Uses PostgreSQL 17 `pg_dump` (custom compressed format `-Fc`, `--schema=public`) against the direct Prisma Postgres endpoint, excluding Prisma-specific internals (`ppg` schema and `prisma_postgres` extension) so dumps are 100% portable to any Postgres provider.
   - Automatically performs a **live `pg_restore` drill** into an ephemeral `postgres:17-alpine` container (with `--exit-on-error`), checks table row counts and foreign-key integrity, and logs the verified counts in the GitHub Actions job summary.
   - Uploads the verified dump to `s3://<bucket>/postgres/pic-speak-YYYY-MM-DD_HHMMSSZ.dump` (server-side encrypted with SSE-S3).
   - S3 Lifecycle rule automatically deletes Postgres dumps older than **30 days**.
2. **Blob job (`backup-blobs`)**
   - Runs `scripts/backup-blobs.ts` for an **incremental, append-only** sync.
   - Lists Vercel Blob and S3, and only copies newly uploaded images/audio to `s3://<bucket>/blobs/files/<pathname>`.
   - Writes a URL manifest to `s3://<bucket>/blobs/manifests/YYYY-MM-DD.json` and `latest.json`.
   - Never deletes objects from S3 — even if a card/board is deleted in the app (or CI keys were compromised), historical media stays intact in S3.

### S3 Bucket Layout

```text
s3://<S3_BACKUP_BUCKET>/
├── postgres/
│   └── pic-speak-2026-12-07_030000Z.dump   # Auto-expired after 30 days via Lifecycle rule
└── blobs/
    ├── files/
    │   └── <original-vercel-blob-pathname> # Kept indefinitely (append-only)
    └── manifests/
        ├── 2026-12-07.json                 # Auto-expired after 90 days (optional)
        └── latest.json
```

---

## One-Time AWS & GitHub Setup

> **Status:** AWS resources are already provisioned in `eu-west-2` using GitHub Actions OIDC (no static AWS access keys). Only the GitHub Actions secrets in Step 4 need to be set once.

### 1. S3 Bucket (`robs-pic-speak-backups`, `eu-west-2`)

- **Block Public Access:** all 4 settings enabled (fully private).
- **Default encryption:** SSE-S3 (`AES256`) with S3 Bucket Key enabled.

### 2. S3 Lifecycle Rules (Retention)

- `expire-postgres-dumps-30d`: expires objects under `postgres/` after **30 days**.
- `expire-blob-manifests-90d`: expires dated manifests under `blobs/manifests/20` after **90 days** (`latest.json` is kept).
- `blobs/files/`: no expiration rule (images and audio are kept indefinitely).

### 3. Least-Privilege IAM Role via GitHub OIDC (`pic-speak-backup-ci`)

Instead of long-lived AWS access keys, GitHub Actions exchanges a short-lived OIDC token (`token.actions.githubusercontent.com`) for temporary credentials by assuming IAM role `pic-speak-backup-ci`.

- **Trust policy:** restricted strictly to `repo:croftr/pic-speak:ref:refs/heads/main` with audience `sts.amazonaws.com` (PRs and other branches cannot assume the role).
- **Inline policy (`pic-speak-s3-backup-write-only`):** grants only `s3:ListBucket` on `robs-pic-speak-backups` and `s3:PutObject` on `postgres/*` and `blobs/*`.

> **Why no `s3:DeleteObject` or `s3:GetObject`?** The backup role only needs to list keys and upload new backups. Even if a workflow were compromised, it could not read or wipe existing backups. When restoring locally, use your own AWS SSO / admin credentials.

### 4. Add GitHub Actions Secrets

In your GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret Name | Value | Notes |
|---|---|---|
| `AWS_BACKUP_ROLE_ARN` | `arn:aws:iam::<account-id>:role/pic-speak-backup-ci` | Role assumed via GitHub OIDC |
| `AWS_REGION` | `eu-west-2` | Region of the backup S3 bucket |
| `S3_BACKUP_BUCKET` | `robs-pic-speak-backups` | Bucket name only (no `s3://`) |
| `POSTGRES_URL_NON_POOLING` | Direct `postgres://...@db.prisma.io:5432/...` URL | Optional if `POSTGRES_URL` is already direct (not pooled) |

*(Your repo already has `POSTGRES_URL` and `BLOB_READ_WRITE_TOKEN` configured from the E2E workflow — double-check both point to production.)*

### 5. Run & Verify Your First Backup

1. Go to GitHub → **Actions → Daily Backup (Postgres & Blobs -> S3) → Run workflow**.
2. Confirm both **Backup Postgres to S3** and **Sync Vercel Blobs to S3** succeed and review the job summary.
3. In AWS S3, verify you see:
   - `postgres/pic-speak-YYYY-MM-DD_HHMMSSZ.dump`
   - `blobs/files/...`
   - `blobs/manifests/latest.json`

GitHub will automatically email you if a scheduled backup run ever fails (check **GitHub Settings → Notifications → Actions** to ensure failure notifications are enabled).

---

## Restore Runbook

> **Important:** Use AWS credentials that have **`s3:GetObject` + `s3:ListBucket`** permissions (your personal/admin AWS CLI profile), not the write-only CI backup user.

### Scenario A: Postgres Lost or Corrupted (Vercel Blob Intact)

This is the most common failure (bad migration, accidental `DELETE`, DB outage). Your Vercel Blob files are untouched, so restoring Postgres brings everything back immediately.

1. **Install PostgreSQL 17 client tools** (`pg_restore`) locally if not already installed.
2. **Download the latest dump from S3:**
   ```bash
   # List available dumps
   aws s3 ls s3://$S3_BACKUP_BUCKET/postgres/

   # Download the chosen dump
   aws s3 cp s3://$S3_BACKUP_BUCKET/postgres/pic-speak-YYYY-MM-DD_HHMMSSZ.dump ./restore.dump
   ```
3. **Provision or target your destination Postgres database** (use the **direct**, non-pooled URL, e.g. `db.prisma.io:5432`, Neon, or Supabase).
4. **Restore the dump:**
   ```bash
   pg_restore \
     --no-owner \
     --no-acl \
     --clean \
     --if-exists \
     --dbname="$NEW_POSTGRES_URL_NON_POOLING" \
     ./restore.dump
   ```
   *(If restoring into a completely empty brand-new database, `--clean --if-exists` is harmless; if any non-fatal notices appear for absent objects, they can be ignored.)*
5. **Update Vercel environment variables** (`POSTGRES_URL`, `POSTGRES_URL_NON_POOLING`, `DATABASE_URL`) if you provisioned a new DB, redeploy, and verify boards, images, and audio load.
6. **Delete the local dump file** (`rm ./restore.dump`) when done.

---

### Scenario B: Both Postgres and Vercel Blob Lost (Full Disaster Recovery)

If the Vercel Blob store itself was deleted or replaced:

1. **Restore Postgres first** using Scenario A above.
2. **Create a new Vercel Blob store** in Vercel and set its `BLOB_READ_WRITE_TOKEN` in `.env.local` (and Vercel project settings).
3. **Preview the Blob restore (dry run — safe, makes no changes):**
   ```bash
   npm run restore:blobs
   ```
   *(If you are migrating to a brand-new Blob store while the old URLs are still temporarily reachable, add `--all`.)*
4. **Execute the Blob restore and rewrite URLs in Postgres:**
   ```bash
   npm run restore:blobs -- --apply
   ```
   This downloads each missing image/audio file from S3, uploads it to the new Vercel Blob store, and updates `cards.image_url`, `cards.audio_url`, and `boards.cover_image_url` inside a single Postgres transaction.
5. **Verify** by opening your boards in the app and tapping cards to confirm images and audio play.

---

### Scenario C: Recover a Single Accidentally Deleted Image or Audio File

Because `blobs/files/` in S3 is append-only, deleted media remains in S3:

1. Find the file in S3 (`aws s3 ls s3://$S3_BACKUP_BUCKET/blobs/files/ --recursive | grep <filename>`), or inspect an earlier `blobs/manifests/YYYY-MM-DD.json`.
2. Download it with `aws s3 cp` and re-upload it through the app UI (or re-run `npm run restore:blobs -- --apply` after restoring the DB row).

---

## Automated & Manual Restore Verification

Every run of `.github/workflows/backup.yml` automatically restores the fresh `.dump` into a clean `postgres:17-alpine` container (`pg_restore --exit-on-error`), checks row counts for every `public` table, and asserts zero orphaned cards before uploading to S3.

If you ever want to test restoring an older dump downloaded from S3 manually:

1. Spin up a throwaway local Postgres 17 container (`docker run --rm -e POSTGRES_PASSWORD=test -p 5439:5432 postgres:17`) or a temporary branch/free DB.
2. Download your latest `.dump` from S3 and run `pg_restore` into that throwaway DB.
3. Run `psql` to confirm row counts:
   ```sql
   SELECT 'boards' AS tbl, count(*) FROM boards
   UNION ALL SELECT 'cards', count(*) FROM cards
   UNION ALL SELECT 'board_likes', count(*) FROM board_likes
   UNION ALL SELECT 'board_comments', count(*) FROM board_comments;
   ```
4. Tear down the throwaway DB and delete the local `.dump` file.
