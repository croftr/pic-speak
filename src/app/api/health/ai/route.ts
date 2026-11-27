import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { del, put } from '@vercel/blob';
import {
    DEFAULT_TTS_VOICE,
    IMAGE_GEN_MODEL,
    generateBoardImage,
    synthesizeSpeech,
} from '@/lib/ai';
import { sendHealthAlertEmail, type HealthCheckItem } from '@/lib/email';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function isAuthorized(request: Request, cronSecret: string): boolean {
    const authHeader = request.headers.get('authorization');
    if (!authHeader) return false;

    const expected = `Bearer ${cronSecret}`;
    const actualBuf = Buffer.from(authHeader);
    const expectedBuf = Buffer.from(expected);

    if (actualBuf.length !== expectedBuf.length) {
        return false;
    }

    return timingSafeEqual(actualBuf, expectedBuf);
}

function getAlertRecipients(): string[] {
    const raw = process.env.HEALTH_ALERT_EMAIL || process.env.ADMIN_EMAILS || '';
    return raw
        .split(',')
        .map(email => email.trim())
        .filter(Boolean);
}

async function checkImageGeneration(): Promise<HealthCheckItem> {
    const start = Date.now();
    try {
        const result = await generateBoardImage('red apple');
        const bytes = Buffer.from(result.base64, 'base64').length;
        if (bytes < 100) {
            throw new Error(`Generated image unexpectedly small (${bytes} bytes)`);
        }

        return {
            name: 'AI Image Generation',
            ok: true,
            durationMs: Date.now() - start,
            details: `${IMAGE_GEN_MODEL} (${(bytes / 1024).toFixed(1)} KB ${result.mimeType})`,
        };
    } catch (error) {
        return {
            name: 'AI Image Generation',
            ok: false,
            durationMs: Date.now() - start,
            error: error instanceof Error ? error.message : String(error),
        };
    }
}

async function checkTtsAndBlob(): Promise<HealthCheckItem> {
    const start = Date.now();
    let uploadedUrl: string | null = null;

    try {
        const result = await synthesizeSpeech('hello');
        if (result.audioBuffer.length < 100) {
            throw new Error(`Generated audio unexpectedly small (${result.audioBuffer.length} bytes)`);
        }

        const fileName = `health-check-${Date.now()}.mp3`;
        const blob = await put(fileName, result.audioBuffer, {
            access: 'public',
            addRandomSuffix: true,
            contentType: 'audio/mpeg',
        });
        uploadedUrl = blob.url;

        return {
            name: 'Text-to-Speech & Blob Storage',
            ok: true,
            durationMs: Date.now() - start,
            details: `${DEFAULT_TTS_VOICE} (${(result.audioBuffer.length / 1024).toFixed(1)} KB MP3 uploaded & cleaned up)`,
        };
    } catch (error) {
        return {
            name: 'Text-to-Speech & Blob Storage',
            ok: false,
            durationMs: Date.now() - start,
            error: error instanceof Error ? error.message : String(error),
        };
    } finally {
        if (uploadedUrl) {
            try {
                await del(uploadedUrl);
            } catch (cleanupError) {
                logger.warn('Failed to delete health check blob', {
                    operation: 'ai_health_check',
                    url: uploadedUrl,
                    error: cleanupError instanceof Error ? cleanupError.message : String(cleanupError),
                });
            }
        }
    }
}

export async function GET(request: Request) {
    const requestId = crypto.randomUUID().slice(0, 8);
    const log = logger.withContext({ requestId, operation: 'ai_health_check' });

    const cronSecret = process.env.CRON_SECRET;
    if (!cronSecret) {
        log.error('CRON_SECRET is not configured');
        return NextResponse.json(
            { ok: false, error: 'Health check endpoint not configured' },
            { status: 500 }
        );
    }

    if (!isAuthorized(request, cronSecret)) {
        log.warn('Unauthorized AI health check attempt');
        return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const timestamp = new Date().toISOString();
    log.info('Starting scheduled AI health check');

    const [imageGen, ttsAndBlob] = await Promise.all([
        checkImageGeneration(),
        checkTtsAndBlob(),
    ]);

    const checks = [imageGen, ttsAndBlob];
    const allOk = checks.every(c => c.ok);

    if (allOk) {
        log.info('AI health check passed', {
            imageGenMs: imageGen.durationMs,
            ttsAndBlobMs: ttsAndBlob.durationMs,
        });

        return NextResponse.json({
            ok: true,
            timestamp,
            checks: { imageGen, ttsAndBlob },
        });
    }

    log.error('AI health check failed', undefined, { checks });

    const recipients = getAlertRecipients();
    let alertSent = false;
    if (recipients.length > 0) {
        alertSent = await sendHealthAlertEmail(recipients, checks, timestamp);
    } else {
        log.warn('No HEALTH_ALERT_EMAIL or ADMIN_EMAILS configured; skipping alert email');
    }

    return NextResponse.json(
        {
            ok: false,
            timestamp,
            alertSent,
            checks: { imageGen, ttsAndBlob },
        },
        { status: 500 }
    );
}
