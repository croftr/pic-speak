/**
 * Incremental Vercel Blob -> AWS S3 Backup Script
 *
 * Lists all objects in Vercel Blob and copies any files not yet present in S3
 * under `<prefix>/files/<pathname>`. Append-only: never deletes from S3, so
 * the CI IAM user does not need s3:DeleteObject and accidentally deleted blobs
 * remain recoverable from S3.
 *
 * Also writes a snapshot manifest to `<prefix>/manifests/YYYY-MM-DD.json` and
 * `<prefix>/manifests/latest.json` mapping original Vercel Blob URLs to S3 keys
 * for deterministic disaster recovery.
 *
 * Usage:
 *   npm run backup:blobs
 *   npm run backup:blobs -- --dry-run
 *   npm run backup:blobs -- --prefix=blobs --summary-file=/path/to/summary.md
 *
 * Required env vars:
 *   BLOB_READ_WRITE_TOKEN
 *   S3_BACKUP_BUCKET
 *   AWS_REGION (or AWS_DEFAULT_REGION)
 *   AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY (or AWS SDK credential chain)
 */

import { list, type ListBlobResultBlob } from '@vercel/blob';
import {
    ListObjectsV2Command,
    PutObjectCommand,
    S3Client,
} from '@aws-sdk/client-s3';
import { config } from 'dotenv';
import fs from 'fs/promises';

config({ path: '.env.local' });

const CONCURRENCY = 5;
const FETCH_TIMEOUT_MS = 30_000;
const MAX_RETRIES = 3;

interface ManifestEntry {
    pathname: string;
    url: string;
    s3Key: string;
    size: number;
    uploadedAt: string;
}

interface BlobManifest {
    version: 1;
    generatedAt: string;
    totalBlobs: number;
    totalBytes: number;
    blobs: ManifestEntry[];
}

function parseArgValue(args: string[], flag: string): string | undefined {
    const prefix = `${flag}=`;
    const found = args.find((a) => a.startsWith(prefix));
    return found ? found.slice(prefix.length) : undefined;
}

function normalizePathname(pathname: string): string {
    return pathname.replace(/^\/+/, '');
}

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

async function listAllVercelBlobs(token: string): Promise<ListBlobResultBlob[]> {
    const all: ListBlobResultBlob[] = [];
    let cursor: string | undefined;

    do {
        const page = await list({ token, cursor, limit: 1000 });
        all.push(...page.blobs);
        cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);

    return all;
}

async function listExistingS3Keys(
    s3: S3Client,
    bucket: string,
    filesPrefix: string
): Promise<Set<string>> {
    const keys = new Set<string>();
    let continuationToken: string | undefined;

    do {
        const res = await s3.send(
            new ListObjectsV2Command({
                Bucket: bucket,
                Prefix: filesPrefix,
                ContinuationToken: continuationToken,
            })
        );
        for (const obj of res.Contents ?? []) {
            if (obj.Key) {
                keys.add(obj.Key);
            }
        }
        continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined;
    } while (continuationToken);

    return keys;
}

async function fetchWithRetry(url: string): Promise<{ buffer: Buffer; contentType: string }> {
    let lastError: unknown;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
            const response = await fetch(url, {
                signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status} ${response.statusText}`);
            }
            const arrayBuffer = await response.arrayBuffer();
            const contentType =
                response.headers.get('content-type') || 'application/octet-stream';
            return { buffer: Buffer.from(arrayBuffer), contentType };
        } catch (err) {
            lastError = err;
            if (attempt < MAX_RETRIES) {
                const backoffMs = attempt * 1000;
                await new Promise((r) => setTimeout(r, backoffMs));
            }
        }
    }

    throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function runWithConcurrency<T>(
    items: T[],
    concurrency: number,
    worker: (item: T) => Promise<void>
): Promise<void> {
    let index = 0;

    async function next(): Promise<void> {
        while (index < items.length) {
            const current = items[index++];
            await worker(current);
        }
    }

    const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => next());
    await Promise.all(workers);
}

async function main(): Promise<void> {
    const args = process.argv.slice(2);
    const dryRun = args.includes('--dry-run');
    const prefix = (parseArgValue(args, '--prefix') ?? 'blobs').replace(/^\/+|\/+$/g, '');
    const summaryFile = parseArgValue(args, '--summary-file');

    const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
    const bucket = process.env.S3_BACKUP_BUCKET;
    const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION;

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

    const filesPrefix = `${prefix}/files/`;
    const manifestsPrefix = `${prefix}/manifests/`;
    const s3 = new S3Client({ region });

    console.log(`\nVercel Blob -> S3 incremental backup${dryRun ? ' (DRY RUN)' : ''}`);
    console.log(`  Bucket: s3://${bucket}/${prefix}/`);
    console.log(`  Region: ${region}\n`);

    console.log('Listing Vercel Blob objects...');
    const blobs = await listAllVercelBlobs(blobToken);
    const totalBytes = blobs.reduce((sum, b) => sum + b.size, 0);
    console.log(`  Found ${blobs.length} blob(s) (${formatBytes(totalBytes)} total).`);

    console.log(`Listing existing S3 objects under ${filesPrefix}...`);
    const existingKeys = await listExistingS3Keys(s3, bucket, filesPrefix);
    console.log(`  Found ${existingKeys.size} object(s) already in S3.`);

    const toUpload = blobs.filter(
        (b) => !existingKeys.has(`${filesPrefix}${normalizePathname(b.pathname)}`)
    );
    const alreadyBackedUp = blobs.length - toUpload.length;
    const uploadBytes = toUpload.reduce((sum, b) => sum + b.size, 0);

    console.log(
        `\nSync plan: ${toUpload.length} new file(s) to upload (${formatBytes(uploadBytes)}), ${alreadyBackedUp} already backed up.`
    );

    let uploadedCount = 0;
    let uploadedBytes = 0;
    const failures: Array<{ pathname: string; error: string }> = [];

    if (dryRun) {
        for (const b of toUpload.slice(0, 20)) {
            console.log(`  [dry-run] would upload ${b.pathname} (${formatBytes(b.size)})`);
        }
        if (toUpload.length > 20) {
            console.log(`  [dry-run] ...and ${toUpload.length - 20} more.`);
        }
    } else if (toUpload.length > 0) {
        await runWithConcurrency(toUpload, CONCURRENCY, async (blob) => {
            const normalized = normalizePathname(blob.pathname);
            const s3Key = `${filesPrefix}${normalized}`;
            try {
                const { buffer, contentType } = await fetchWithRetry(blob.url);
                await s3.send(
                    new PutObjectCommand({
                        Bucket: bucket,
                        Key: s3Key,
                        Body: buffer,
                        ContentType: contentType,
                        ServerSideEncryption: 'AES256',
                        Metadata: {
                            'source-url': blob.url,
                            'uploaded-at': blob.uploadedAt.toISOString(),
                            'blob-pathname': encodeURIComponent(normalized),
                        },
                    })
                );
                uploadedCount++;
                uploadedBytes += buffer.length;
                if (uploadedCount % 25 === 0 || uploadedCount === toUpload.length) {
                    console.log(`  Uploaded ${uploadedCount}/${toUpload.length}...`);
                }
            } catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                console.error(`  FAILED ${blob.pathname}: ${message}`);
                failures.push({ pathname: blob.pathname, error: message });
            }
        });
    }

    if (!dryRun && failures.length === 0) {
        const now = new Date();
        const dateStamp = now.toISOString().slice(0, 10);
        const manifest: BlobManifest = {
            version: 1,
            generatedAt: now.toISOString(),
            totalBlobs: blobs.length,
            totalBytes,
            blobs: blobs.map((b) => {
                const normalized = normalizePathname(b.pathname);
                return {
                    pathname: normalized,
                    url: b.url,
                    s3Key: `${filesPrefix}${normalized}`,
                    size: b.size,
                    uploadedAt: b.uploadedAt.toISOString(),
                };
            }),
        };

        const manifestBody = JSON.stringify(manifest, null, 2);
        const manifestKeys = [
            `${manifestsPrefix}${dateStamp}.json`,
            `${manifestsPrefix}latest.json`,
        ];

        for (const key of manifestKeys) {
            await s3.send(
                new PutObjectCommand({
                    Bucket: bucket,
                    Key: key,
                    Body: manifestBody,
                    ContentType: 'application/json',
                    ServerSideEncryption: 'AES256',
                })
            );
        }
        console.log(`\nWrote manifest to s3://${bucket}/${manifestsPrefix}${dateStamp}.json and latest.json.`);
    }

    if (summaryFile) {
        const lines = [
            '### Vercel Blob Backup',
            `- **Total blobs in Vercel Blob:** ${blobs.length} (${formatBytes(totalBytes)})`,
            `- **Already in S3:** ${alreadyBackedUp}`,
            `- **Newly uploaded:** ${dryRun ? `${toUpload.length} (dry run)` : `${uploadedCount} (${formatBytes(uploadedBytes)})`}`,
            `- **Failures:** ${failures.length}`,
            '',
        ];
        await fs.appendFile(summaryFile, `${lines.join('\n')}\n`, 'utf-8');
    }

    if (failures.length > 0) {
        console.error(`\nCompleted with ${failures.length} failure(s). Manifest was NOT updated.`);
        process.exit(1);
    }

    console.log('\nVercel Blob backup complete.');
}

main()
    .then(() => process.exit(0))
    .catch((err) => {
        console.error('Fatal error during Blob backup:', err);
        process.exit(1);
    });
