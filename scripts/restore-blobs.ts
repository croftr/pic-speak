/**
 * Disaster Recovery: AWS S3 -> Vercel Blob Restore Script
 *
 * Only needed if the Vercel Blob store itself was lost or replaced (or if
 * specific deleted images/audio need to be recovered). If only Postgres was
 * lost, `pg_restore` alone is sufficient because existing Blob URLs keep working.
 *
 * What this script does:
 *   1. Queries Postgres for all distinct Vercel Blob URLs referenced by
 *      `cards.image_url`, `cards.audio_url`, and `boards.cover_image_url`.
 *   2. Checks each URL with an HTTP HEAD request (unless `--all` is passed) to
 *      find broken/missing media.
 *   3. Locates each missing file in S3 via the backup manifest (with fallback
 *      to `blobs/files/<pathname>` for older historical dumps).
 *   4. Uploads the file to the current Vercel Blob store (`BLOB_READ_WRITE_TOKEN`).
 *   5. Rewrites old URLs -> new URLs in Postgres inside a single transaction.
 *
 * Safety: runs in DRY RUN mode by default. Pass `--apply` to execute uploads
 * and database updates.
 *
 * Usage:
 *   npm run restore:blobs                             # Dry run (missing URLs only)
 *   npm run restore:blobs -- --apply                  # Restore missing URLs
 *   npm run restore:blobs -- --all --apply            # Re-upload ALL referenced blobs to a new store
 *   npm run restore:blobs -- --manifest=blobs/manifests/2026-12-01.json --apply
 *
 * Required env vars:
 *   POSTGRES_URL_NON_POOLING (or POSTGRES_URL)
 *   BLOB_READ_WRITE_TOKEN
 *   S3_BACKUP_BUCKET
 *   AWS_REGION (or AWS_DEFAULT_REGION)
 *   AWS credentials with s3:GetObject + s3:ListBucket (use admin/restore credentials,
 *   not the backup-only CI user)
 */

import { put } from '@vercel/blob';
import {
    GetObjectCommand,
    HeadObjectCommand,
    S3Client,
} from '@aws-sdk/client-s3';
import { Client } from 'pg';
import { config } from 'dotenv';

config({ path: '.env.local' });

interface ManifestEntry {
    pathname: string;
    url: string;
    s3Key: string;
    size: number;
    uploadedAt: string;
}

interface BlobManifest {
    version: number;
    generatedAt: string;
    blobs: ManifestEntry[];
}

function parseArgValue(args: string[], flag: string): string | undefined {
    const prefix = `${flag}=`;
    const found = args.find((a) => a.startsWith(prefix));
    return found ? found.slice(prefix.length) : undefined;
}

function isVercelBlobUrl(url: string): boolean {
    try {
        const parsed = new URL(url);
        return parsed.hostname.endsWith('.blob.vercel-storage.com');
    } catch {
        return false;
    }
}

function pathnameFromUrl(url: string): string | null {
    try {
        return decodeURIComponent(new URL(url).pathname).replace(/^\/+/, '');
    } catch {
        return null;
    }
}

async function isUrlReachable(url: string): Promise<boolean> {
    try {
        const res = await fetch(url, {
            method: 'HEAD',
            signal: AbortSignal.timeout(10_000),
        });
        return res.ok;
    } catch {
        return false;
    }
}

async function readS3Buffer(
    s3: S3Client,
    bucket: string,
    key: string
): Promise<{ buffer: Buffer; contentType: string }> {
    const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!res.Body) {
        throw new Error(`Empty response body for s3://${bucket}/${key}`);
    }
    const bytes = await res.Body.transformToByteArray();
    return {
        buffer: Buffer.from(bytes),
        contentType: res.ContentType || 'application/octet-stream',
    };
}

async function s3KeyExists(s3: S3Client, bucket: string, key: string): Promise<boolean> {
    try {
        await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        return true;
    } catch {
        return false;
    }
}

async function loadManifest(
    s3: S3Client,
    bucket: string,
    manifestKey: string
): Promise<Map<string, ManifestEntry>> {
    const map = new Map<string, ManifestEntry>();
    try {
        const { buffer } = await readS3Buffer(s3, bucket, manifestKey);
        const parsed = JSON.parse(buffer.toString('utf-8')) as BlobManifest;
        for (const entry of parsed.blobs ?? []) {
            map.set(entry.url, entry);
        }
        console.log(`  Loaded manifest s3://${bucket}/${manifestKey} (${map.size} entries).`);
    } catch (err) {
        console.warn(
            `  Warning: could not load manifest s3://${bucket}/${manifestKey} (${err instanceof Error ? err.message : String(err)}). Falling back to URL pathname lookup.`
        );
    }
    return map;
}

async function main(): Promise<void> {
    const args = process.argv.slice(2);
    const apply = args.includes('--apply');
    const restoreAll = args.includes('--all');
    const prefix = (parseArgValue(args, '--prefix') ?? 'blobs').replace(/^\/+|\/+$/g, '');
    const manifestKey =
        parseArgValue(args, '--manifest') ?? `${prefix}/manifests/latest.json`;

    const dbUrl = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL;
    const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
    const bucket = process.env.S3_BACKUP_BUCKET;
    const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION;

    if (!dbUrl) {
        console.error('Error: POSTGRES_URL_NON_POOLING or POSTGRES_URL is not set.');
        process.exit(1);
    }
    if (!blobToken) {
        console.error('Error: BLOB_READ_WRITE_TOKEN is not set.');
        process.exit(1);
    }
    if (!bucket) {
        console.error('Error: S3_BACKUP_BUCKET is not set.');
        process.exit(1);
    }
    if (!region) {
        console.error('Error: AWS_REGION (or AWS_DEFAULT_REGION) is not set.');
        process.exit(1);
    }

    console.log(`\nAWS S3 -> Vercel Blob restore${apply ? ' (APPLY MODE)' : ' (DRY RUN — pass --apply to execute)'}`);
    console.log(`  Bucket: s3://${bucket}/${prefix}/`);
    console.log(`  Scope:  ${restoreAll ? 'ALL referenced Blob URLs' : 'Missing/broken Blob URLs only'}\n`);

    const s3 = new S3Client({ region });
    const manifestByUrl = await loadManifest(s3, bucket, manifestKey);

    const db = new Client({
        connectionString: dbUrl,
        ssl: { rejectUnauthorized: false },
    });
    await db.connect();

    try {
        const res = await db.query<{ url: string }>(`
            SELECT DISTINCT url FROM (
                SELECT image_url AS url FROM cards WHERE image_url IS NOT NULL
                UNION
                SELECT audio_url AS url FROM cards WHERE audio_url IS NOT NULL
                UNION
                SELECT cover_image_url AS url FROM boards WHERE cover_image_url IS NOT NULL
            ) AS all_urls
        `);

        const referencedUrls = res.rows.map((r) => r.url).filter(isVercelBlobUrl);
        console.log(`  Found ${referencedUrls.length} distinct Vercel Blob URL(s) referenced in Postgres.`);

        const toRestore: string[] = [];
        if (restoreAll) {
            toRestore.push(...referencedUrls);
        } else {
            console.log('  Checking reachability of referenced URLs...');
            for (const url of referencedUrls) {
                const ok = await isUrlReachable(url);
                if (!ok) {
                    toRestore.push(url);
                }
            }
            console.log(`  Found ${toRestore.length} unreachable URL(s) needing restore.`);
        }

        if (toRestore.length === 0) {
            console.log('\nNothing to restore.');
            return;
        }

        const urlReplacements = new Map<string, string>();
        const missingFromS3: string[] = [];
        const failedRestores: Array<{ url: string; error: string }> = [];

        for (const oldUrl of toRestore) {
            const manifestEntry = manifestByUrl.get(oldUrl);
            const fallbackPathname = pathnameFromUrl(oldUrl);
            const pathname = manifestEntry?.pathname ?? fallbackPathname;
            const s3Key =
                manifestEntry?.s3Key ??
                (pathname ? `${prefix}/files/${pathname}` : null);

            if (!pathname || !s3Key) {
                missingFromS3.push(oldUrl);
                continue;
            }

            if (!apply) {
                const exists = await s3KeyExists(s3, bucket, s3Key);
                if (exists) {
                    console.log(`  [dry-run] would restore ${pathname} from s3://${bucket}/${s3Key}`);
                } else {
                    console.warn(`  [dry-run] MISSING in S3: ${s3Key} (for ${oldUrl})`);
                    missingFromS3.push(oldUrl);
                }
                continue;
            }

            try {
                const { buffer, contentType } = await readS3Buffer(s3, bucket, s3Key);
                const uploaded = await put(pathname, buffer, {
                    access: 'public',
                    addRandomSuffix: false,
                    allowOverwrite: true,
                    contentType,
                    token: blobToken,
                });
                urlReplacements.set(oldUrl, uploaded.url);
                console.log(`  Restored ${pathname} -> ${uploaded.url}`);
            } catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                console.error(`  FAILED to restore ${oldUrl} (${s3Key}): ${message}`);
                failedRestores.push({ url: oldUrl, error: message });
            }
        }

        if (apply && urlReplacements.size > 0) {
            console.log(`\nUpdating ${urlReplacements.size} URL(s) in Postgres...`);
            await db.query('BEGIN');
            try {
                let cardImages = 0;
                let cardAudios = 0;
                let boardCovers = 0;

                for (const [oldUrl, newUrl] of urlReplacements.entries()) {
                    if (oldUrl === newUrl) continue;
                    const r1 = await db.query(
                        'UPDATE cards SET image_url = $1 WHERE image_url = $2',
                        [newUrl, oldUrl]
                    );
                    cardImages += r1.rowCount ?? 0;

                    const r2 = await db.query(
                        'UPDATE cards SET audio_url = $1 WHERE audio_url = $2',
                        [newUrl, oldUrl]
                    );
                    cardAudios += r2.rowCount ?? 0;

                    const r3 = await db.query(
                        'UPDATE boards SET cover_image_url = $1 WHERE cover_image_url = $2',
                        [newUrl, oldUrl]
                    );
                    boardCovers += r3.rowCount ?? 0;
                }

                await db.query('COMMIT');
                console.log(
                    `  Updated Postgres rows: ${cardImages} card image(s), ${cardAudios} card audio(s), ${boardCovers} board cover(s).`
                );
            } catch (err) {
                await db.query('ROLLBACK');
                throw err;
            }
        }

        if (missingFromS3.length > 0) {
            console.warn(`\nWarning: ${missingFromS3.length} URL(s) were not found in S3.`);
        }
        if (failedRestores.length > 0) {
            console.error(`\nCompleted with ${failedRestores.length} error(s).`);
            process.exit(1);
        }

        console.log(`\nRestore ${apply ? 'complete' : 'dry run complete'}.`);
    } finally {
        await db.end();
    }
}

main()
    .then(() => process.exit(0))
    .catch((err) => {
        console.error('Fatal error during Blob restore:', err);
        process.exit(1);
    });
