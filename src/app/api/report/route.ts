import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getBoard } from '@/lib/storage';
import { sendContentReportEmail } from '@/lib/email';
import { LEGAL } from '@/lib/legal';
import { logger } from '@/lib/logger';

const VALID_REASONS = new Set([
    'inappropriate',
    'harassment',
    'spam',
    'privacy',
    'copyright',
    'other',
]);

const REASON_LABELS: Record<string, string> = {
    inappropriate: 'Inappropriate or offensive content',
    harassment: 'Harassment or hate speech',
    spam: 'Spam or misleading content',
    privacy: 'Privacy concern (e.g. unconsented photo)',
    copyright: 'Copyright infringement',
    other: 'Other',
};

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { targetType, boardId, commentId, commentExcerpt, reason, details } = body ?? {};

        if (targetType !== 'board' && targetType !== 'comment') {
            return NextResponse.json({ error: 'Invalid report target' }, { status: 400 });
        }

        if (typeof boardId !== 'string' || !boardId.trim() || boardId.length > 100) {
            return NextResponse.json({ error: 'Invalid board ID' }, { status: 400 });
        }

        if (typeof reason !== 'string' || !VALID_REASONS.has(reason)) {
            return NextResponse.json({ error: 'Please select a valid reason' }, { status: 400 });
        }

        if (details !== undefined && (typeof details !== 'string' || details.length > 500)) {
            return NextResponse.json({ error: 'Details must be 500 characters or fewer' }, { status: 400 });
        }

        const { userId } = await auth();
        const board = await getBoard(boardId.trim()).catch(() => undefined);

        const cleanDetails = typeof details === 'string' ? details.trim() : undefined;
        const cleanCommentId = typeof commentId === 'string' ? commentId.trim().slice(0, 100) : undefined;
        const cleanExcerpt = typeof commentExcerpt === 'string' ? commentExcerpt.trim().slice(0, 300) : undefined;
        const reasonLabel = REASON_LABELS[reason] || reason;

        logger.warn('Content reported', {
            targetType,
            boardId: boardId.trim(),
            commentId: cleanCommentId,
            reason,
            reporterId: userId || 'anonymous',
        });

        const recipientEmail = process.env.REPORT_EMAIL || LEGAL.supportEmail;

        await sendContentReportEmail({
            recipientEmail,
            targetType,
            boardId: boardId.trim(),
            boardName: board?.name,
            commentId: cleanCommentId,
            commentExcerpt: cleanExcerpt,
            reason: reasonLabel,
            details: cleanDetails,
            reporterId: userId,
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        logger.error('Failed to process content report', error);
        return NextResponse.json(
            { error: 'Failed to submit report. Please try again.' },
            { status: 500 }
        );
    }
}
