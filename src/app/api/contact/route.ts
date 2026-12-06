import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { sendContactMessageEmail, isEmailConfigured } from '@/lib/email';
import { LEGAL } from '@/lib/legal';
import { logger } from '@/lib/logger';
import { rateLimit, checkGlobalDailyLimit } from '@/lib/rate-limit';

const TOPIC_LABELS: Record<string, string> = {
    feedback: 'Feedback or idea',
    question: 'Question or help',
    story: 'How we use the app',
    bug: 'Something isn\u2019t working',
    other: 'Just saying hello',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getClientIp(request: Request): string {
    const forwardedFor = request.headers.get('x-forwarded-for');
    if (forwardedFor) {
        const first = forwardedFor.split(',')[0]?.trim();
        if (first) return first;
    }
    return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

export async function POST(request: Request) {
    try {
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== 'object') {
            return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
        }

        const { name, email, topic, message, website } = body as Record<string, unknown>;

        // Honeypot field: real users never see or fill this; silently succeed for bots.
        if (typeof website === 'string' && website.trim().length > 0) {
            return NextResponse.json({ success: true });
        }

        if (name !== undefined && (typeof name !== 'string' || name.trim().length > 100)) {
            return NextResponse.json({ error: 'Name must be 100 characters or fewer.' }, { status: 400 });
        }

        if (typeof email !== 'string' || !email.trim() || email.trim().length > 254 || !EMAIL_REGEX.test(email.trim())) {
            return NextResponse.json({ error: 'Please enter a valid email address so I can reply.' }, { status: 400 });
        }

        if (typeof topic !== 'string' || !(topic in TOPIC_LABELS)) {
            return NextResponse.json({ error: 'Please choose a topic.' }, { status: 400 });
        }

        if (typeof message !== 'string' || message.trim().length < 5) {
            return NextResponse.json({ error: 'Please write a short message (at least 5 characters).' }, { status: 400 });
        }

        if (message.trim().length > 2000) {
            return NextResponse.json({ error: 'Message must be 2,000 characters or fewer.' }, { status: 400 });
        }

        const { userId } = await auth();
        const rateKey = userId ? `user:${userId}` : `ip:${getClientIp(request)}`;

        const limited = await rateLimit(rateKey, 'contact', 3, 10 * 60 * 1000);
        if (limited) return limited;

        const globalLimited = await checkGlobalDailyLimit('contact', 200);
        if (globalLimited) return globalLimited;

        const cleanName = typeof name === 'string' ? name.trim() : '';
        const cleanEmail = email.trim();
        const cleanMessage = message.trim();
        const topicLabel = TOPIC_LABELS[topic];
        const recipientEmail = process.env.CONTACT_EMAIL || LEGAL.supportEmail;

        if (!isEmailConfigured()) {
            logger.warn('Contact form submitted while email service is unconfigured', {
                topic,
                userId: userId || 'anonymous',
            });
            return NextResponse.json(
                {
                    error: `The message form isn't available right now — please email ${LEGAL.supportEmail} directly instead.`,
                },
                { status: 503 }
            );
        }

        const sent = await sendContactMessageEmail({
            recipientEmail,
            senderName: cleanName || undefined,
            senderEmail: cleanEmail,
            topic: topicLabel,
            message: cleanMessage,
            userId,
        });

        if (!sent) {
            return NextResponse.json(
                {
                    error: `Couldn't send your message right now. Please email ${LEGAL.supportEmail} directly instead.`,
                },
                { status: 502 }
            );
        }

        logger.info('Contact form message sent', {
            topic,
            userId: userId || 'anonymous',
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        logger.error('Failed to process contact form submission', error);
        return NextResponse.json(
            {
                error: `Something went wrong. Please try again or email ${LEGAL.supportEmail} directly.`,
            },
            { status: 500 }
        );
    }
}
