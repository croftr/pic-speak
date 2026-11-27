import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { put } from '@vercel/blob';
import { rateLimit, checkDailyLimit, checkGlobalDailyLimit } from '@/lib/rate-limit';
import { ALLOWED_TTS_VOICES } from '@/lib/validation';
import { logger } from '@/lib/logger';
import { DEFAULT_TTS_VOICE, synthesizeSpeech } from '@/lib/ai';

// 10 TTS generations per minute per user
const MAX_REQUESTS = 10;
const WINDOW_MS = 60_000;

// Daily caps
const MAX_PER_USER_PER_DAY = 50;
const MAX_GLOBAL_PER_DAY = 2000;

// Maximum text length for TTS (Communication board labels should be short)
const MAX_TEXT_LENGTH = 200;

// Upload timeout (25 seconds - less than Vercel's 30s function timeout)
const UPLOAD_TIMEOUT_MS = 25000;

export async function POST(request: Request) {
    const startTime = Date.now();
    const requestId = crypto.randomUUID().slice(0, 8);
    const log = logger.withContext({ requestId, operation: 'generate_audio' });

    log.info('TTS request started');

    const { userId } = await auth();
    if (!userId) {
        log.warn('Unauthorized TTS attempt');
        return new NextResponse("Unauthorized", { status: 401 });
    }

    const userLog = log.withContext({ userId });

    const limited = await rateLimit(userId, 'generate-audio', MAX_REQUESTS, WINDOW_MS, true);
    if (limited) {
        userLog.warn('Rate limit exceeded');
        return limited;
    }

    // Check daily per-user and global caps
    const dailyLimited = await checkDailyLimit(userId, 'generate-audio', MAX_PER_USER_PER_DAY, true);
    if (dailyLimited) {
        userLog.warn('Daily user limit exceeded');
        return dailyLimited;
    }
    const globalLimited = await checkGlobalDailyLimit('generate-audio', MAX_GLOBAL_PER_DAY);
    if (globalLimited) {
        userLog.warn('Global daily limit exceeded');
        return globalLimited;
    }

    try {
        const { text, languageCode = 'en-US', voiceName } = await request.json();

        if (!text || typeof text !== 'string') {
            userLog.warn('Invalid text input');
            return NextResponse.json(
                { success: false, error: 'Text is required' },
                { status: 400 }
            );
        }

        const trimmedText = text.trim();
        if (trimmedText.length === 0) {
            userLog.warn('Empty text input');
            return NextResponse.json(
                { success: false, error: 'Text cannot be empty' },
                { status: 400 }
            );
        }

        if (trimmedText.length > MAX_TEXT_LENGTH) {
            userLog.warn('Text too long', { length: trimmedText.length, max: MAX_TEXT_LENGTH });
            return NextResponse.json(
                { success: false, error: `Text too long. Maximum ${MAX_TEXT_LENGTH} characters allowed.` },
                { status: 400 }
            );
        }

        // Select voice - use Neural2 for high quality
        // Default to a pleasant female voice suitable for children
        const selectedVoice = voiceName || DEFAULT_TTS_VOICE;

        if (voiceName && !ALLOWED_TTS_VOICES.includes(voiceName)) {
            userLog.warn('Invalid voice requested', { voiceName });
            return NextResponse.json(
                { success: false, error: `Invalid voice. Allowed voices: ${ALLOWED_TTS_VOICES.join(', ')}` },
                { status: 400 }
            );
        }

        userLog.info('Generating audio', {
            textLength: trimmedText.length,
            textSnippet: trimmedText.slice(0, 20),
            voice: selectedVoice,
            language: languageCode
        });

        const { audioBuffer, durationMs: ttsTime } = await synthesizeSpeech(
            trimmedText,
            languageCode,
            selectedVoice
        );

        userLog.info('TTS generated successfully', {
            duration_ms: ttsTime,
            sizeBytes: audioBuffer.length,
            sizeKB: (audioBuffer.length / 1024).toFixed(2)
        });

        // Upload to Vercel Blob
        const fileName = `tts-${Date.now()}.mp3`;
        const blobUploadStart = Date.now();
        userLog.info('Uploading audio to Blob', { fileName });

        const blob = await Promise.race([
            put(fileName, audioBuffer, {
                access: 'public',
                addRandomSuffix: true,
                contentType: 'audio/mpeg',
            }),
            new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('Blob upload timeout')), UPLOAD_TIMEOUT_MS)
            )
        ]);

        const blobUploadTime = Date.now() - blobUploadStart;
        const totalTime = Date.now() - startTime;

        userLog.info('Audio generation complete', {
            url: blob.url,
            upload_duration_ms: blobUploadTime,
            total_duration_ms: totalTime
        });

        return NextResponse.json({
            success: true,
            url: blob.url,
            text: trimmedText,
            voice: selectedVoice,
        });

    } catch (error) {
        const totalTime = Date.now() - startTime;
        userLog.error('TTS generation failed', error, { duration_ms: totalTime });

        // Check for specific error types
        if (error instanceof Error) {
            if (error.message.includes('credentials')) {
                return NextResponse.json(
                    { success: false, error: 'TTS service not configured' },
                    { status: 503 }
                );
            }
            if (error.message.includes('quota') || error.message.includes('QUOTA')) {
                return NextResponse.json(
                    { success: false, error: 'TTS quota exceeded' },
                    { status: 429 }
                );
            }
        }

        return NextResponse.json(
            { success: false, error: 'Failed to generate audio' },
            { status: 500 }
        );
    }
}
