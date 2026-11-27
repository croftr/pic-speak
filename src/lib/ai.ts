import { GoogleGenAI } from '@google/genai';
import { TextToSpeechClient } from '@google-cloud/text-to-speech';

export const IMAGE_GEN_MODEL = 'models/gemini-3.1-flash-image';
export const DEFAULT_TTS_VOICE = 'en-US-Neural2-C';
export const DEFAULT_TTS_LANGUAGE = 'en-US';

export interface GeneratedImageResult {
    base64: string;
    mimeType: string;
    durationMs: number;
}

/**
 * Wraps a user prompt with communication board-appropriate instructions
 * and generates a cartoon-style illustration via Gemini.
 */
export async function generateBoardImage(prompt: string): Promise<GeneratedImageResult> {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) {
        throw new Error('GOOGLE_API_KEY is not set');
    }

    const client = new GoogleGenAI({ apiKey });

    const imagePrompt = `Create a simple, clear cartoon-style illustration suitable for a communication board card for children. The image should be:
- Simple and easy to understand at a glance
- Cartoon or clipart style (not realistic or photographic)
- Bold, clear outlines
- Bright, friendly colors
- Single subject on a clean, simple background
- No text or words in the image

Subject to illustrate: ${prompt}`;

    const start = Date.now();
    const response = await client.models.generateContent({
        model: IMAGE_GEN_MODEL,
        contents: imagePrompt,
        config: {
            responseModalities: ['IMAGE'],
        },
    });
    const durationMs = Date.now() - start;

    const candidate = response.candidates?.[0];
    const part = candidate?.content?.parts?.find(p => p.inlineData);
    if (!part?.inlineData?.data) {
        throw new Error('No image data received from Gemini');
    }

    return {
        base64: part.inlineData.data,
        mimeType: part.inlineData.mimeType || 'image/jpeg',
        durationMs,
    };
}

/**
 * Creates a Google Cloud Text-to-Speech client from environment variables.
 */
export function getTTSClient(): TextToSpeechClient {
    const projectId = process.env.GOOGLE_CLOUD_PROJECT_ID;
    const clientEmail = process.env.GOOGLE_CLOUD_CLIENT_EMAIL;
    let privateKey = process.env.GOOGLE_CLOUD_PRIVATE_KEY;
    const privateKeyBase64 = process.env.GOOGLE_CLOUD_PRIVATE_KEY_BASE64;

    if (!projectId || !clientEmail || (!privateKey && !privateKeyBase64)) {
        throw new Error('Google Cloud TTS credentials not configured');
    }

    // Support base64-encoded private key (recommended for Vercel)
    if (privateKeyBase64) {
        privateKey = Buffer.from(privateKeyBase64, 'base64').toString('utf-8');
    } else if (privateKey) {
        if (privateKey.startsWith('"') && privateKey.endsWith('"')) {
            privateKey = privateKey.slice(1, -1);
        }
        privateKey = privateKey.replace(/\\n/g, '\n');
    }

    return new TextToSpeechClient({
        credentials: {
            client_email: clientEmail,
            private_key: privateKey!,
        },
        projectId,
    });
}

export interface SynthesizedAudioResult {
    audioBuffer: Buffer;
    voice: string;
    durationMs: number;
}

/**
 * Synthesizes MP3 speech audio via Google Cloud Text-to-Speech.
 */
export async function synthesizeSpeech(
    text: string,
    languageCode = DEFAULT_TTS_LANGUAGE,
    voiceName = DEFAULT_TTS_VOICE
): Promise<SynthesizedAudioResult> {
    const client = getTTSClient();

    const start = Date.now();
    const [response] = await client.synthesizeSpeech({
        input: { text },
        voice: {
            languageCode,
            name: voiceName,
        },
        audioConfig: {
            audioEncoding: 'MP3',
            speakingRate: 0.9, // Slightly slower for clarity (good for children)
            pitch: 0.0,
        },
    });
    const durationMs = Date.now() - start;

    if (!response.audioContent) {
        throw new Error('No audio content received from TTS');
    }

    return {
        audioBuffer: Buffer.from(response.audioContent as Uint8Array),
        voice: voiceName,
        durationMs,
    };
}
