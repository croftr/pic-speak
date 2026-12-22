import { Resend } from 'resend';
import { logger } from '@/lib/logger';

// Initialize Resend client (will be null if API key not configured)
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

// Get the from email address, fallback to a default
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'My Voice Board <notifications@myvoiceboard.com>';

// Get the app URL for links in emails.
// Prefer the canonical production domain if NEXT_PUBLIC_APP_URL is unset or still points
// to a legacy *.vercel.app hostname in production.
const CANONICAL_APP_URL = 'https://www.myvoiceboard.com';

function resolveDefaultAppUrl(): string {
    const raw = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '');
    if (!raw) return CANONICAL_APP_URL;
    try {
        const parsed = new URL(raw);
        if (process.env.VERCEL_ENV === 'production' && /\.vercel\.app$/i.test(parsed.hostname)) {
            return CANONICAL_APP_URL;
        }
        return raw;
    } catch {
        return CANONICAL_APP_URL;
    }
}

const APP_URL = resolveDefaultAppUrl();

interface EmailOptions {
    to: string;
    subject: string;
    html: string;
    replyTo?: string;
}

async function sendEmail(options: EmailOptions): Promise<boolean> {
    const log = logger.withContext({ to: options.to, subject: options.subject });

    if (!resend) {
        log.debug('Resend not configured, skipping email send');
        return false;
    }

    try {
        const { error } = await resend.emails.send({
            from: FROM_EMAIL,
            to: options.to,
            subject: options.subject,
            html: options.html,
            ...(options.replyTo ? { replyTo: options.replyTo } : {}),
        });

        if (error) {
            log.error('Failed to send email', error);
            return false;
        }

        log.info('Email sent successfully');
        return true;
    } catch (error) {
        log.error('Error sending email', error);
        return false;
    }
}

// Email template wrapper
function emailWrapper(content: string, footerHtml?: string): string {
    const defaultFooter = `
        <p>You're receiving this because you have a public board on My Voice Board.</p>
        <p>To stop receiving these notifications, edit your board settings.</p>
    `;
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>My Voice Board</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); padding: 30px; border-radius: 16px 16px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 28px;">My Voice Board</h1>
        <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0; font-size: 14px;">Communication Board Builder</p>
    </div>
    <div style="background: #ffffff; padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 16px 16px;">
        ${content}
    </div>
    <div style="text-align: center; padding: 20px; color: #9ca3af; font-size: 12px;">
        ${footerHtml ?? defaultFooter}
    </div>
</body>
</html>
    `;
}

// Send notification when someone likes a board
export async function sendLikeNotification(
    ownerEmail: string,
    boardName: string,
    boardId: string,
    likerName: string,
    totalLikes: number
): Promise<boolean> {
    const boardUrl = `${APP_URL}/board/${boardId}`;

    const content = `
        <div style="text-align: center; margin-bottom: 24px;">
            <div style="font-size: 48px; margin-bottom: 16px;">❤️</div>
            <h2 style="margin: 0; color: #1f2937;">Someone liked your board!</h2>
        </div>

        <p style="font-size: 16px; color: #4b5563;">
            <strong>${likerName}</strong> just liked your board <strong>"${boardName}"</strong>
        </p>

        <div style="background: #f3f4f6; border-radius: 12px; padding: 20px; margin: 24px 0; text-align: center;">
            <p style="margin: 0; color: #6b7280; font-size: 14px;">Total likes</p>
            <p style="margin: 8px 0 0 0; font-size: 32px; font-weight: bold; color: #ef4444;">${totalLikes}</p>
        </div>

        <div style="text-align: center; margin-top: 24px;">
            <a href="${boardUrl}" style="display: inline-block; background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); color: white; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 16px;">
                View Your Board
            </a>
        </div>
    `;

    return sendEmail({
        to: ownerEmail,
        subject: `❤️ ${likerName} liked your board "${boardName}"`,
        html: emailWrapper(content),
    });
}

// Send notification when someone comments on a board
export async function sendCommentNotification(
    ownerEmail: string,
    boardName: string,
    boardId: string,
    commenterName: string,
    commentPreview: string,
    totalComments: number
): Promise<boolean> {
    const boardUrl = `${APP_URL}/board/${boardId}`;

    // Truncate comment preview if too long
    const truncatedComment = commentPreview.length > 150
        ? commentPreview.slice(0, 150) + '...'
        : commentPreview;

    const content = `
        <div style="text-align: center; margin-bottom: 24px;">
            <div style="font-size: 48px; margin-bottom: 16px;">💬</div>
            <h2 style="margin: 0; color: #1f2937;">New comment on your board!</h2>
        </div>

        <p style="font-size: 16px; color: #4b5563;">
            <strong>${commenterName}</strong> commented on your board <strong>"${boardName}"</strong>
        </p>

        <div style="background: #f3f4f6; border-radius: 12px; padding: 20px; margin: 24px 0;">
            <p style="margin: 0; color: #4b5563; font-style: italic; font-size: 15px;">
                "${truncatedComment}"
            </p>
        </div>

        <div style="background: #fef3c7; border-radius: 12px; padding: 16px; margin: 24px 0; text-align: center;">
            <p style="margin: 0; color: #92400e; font-size: 14px;">
                Your board now has <strong>${totalComments} comment${totalComments !== 1 ? 's' : ''}</strong>
            </p>
        </div>

        <div style="text-align: center; margin-top: 24px;">
            <a href="${boardUrl}" style="display: inline-block; background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); color: white; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 16px;">
                View Comment
            </a>
        </div>
    `;

    return sendEmail({
        to: ownerEmail,
        subject: `💬 ${commenterName} commented on "${boardName}"`,
        html: emailWrapper(content),
    });
}

export interface HealthCheckItem {
    name: string;
    ok: boolean;
    durationMs: number;
    details?: string;
    error?: string;
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Send alert email when an automated AI health check fails
export async function sendHealthAlertEmail(
    recipients: string[],
    checks: HealthCheckItem[],
    timestamp: string
): Promise<boolean> {
    if (recipients.length === 0) {
        return false;
    }

    const failedNames = checks.filter(c => !c.ok).map(c => c.name).join(', ');
    const rows = checks.map(c => {
        const badge = c.ok
            ? '<span style="color: #065f46; background: #d1fae5; padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 600;">PASS</span>'
            : '<span style="color: #991b1b; background: #fee2e2; padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 600;">FAIL</span>';
        const info = c.ok
            ? escapeHtml(c.details || 'OK')
            : `<span style="color: #b91c1c;">${escapeHtml(c.error || 'Unknown error')}</span>`;
        return `
            <tr>
                <td style="padding: 10px 12px; border-bottom: 1px solid #e5e7eb; font-weight: 600;">${escapeHtml(c.name)}</td>
                <td style="padding: 10px 12px; border-bottom: 1px solid #e5e7eb;">${badge}</td>
                <td style="padding: 10px 12px; border-bottom: 1px solid #e5e7eb;">${c.durationMs}ms</td>
                <td style="padding: 10px 12px; border-bottom: 1px solid #e5e7eb; font-size: 13px;">${info}</td>
            </tr>
        `;
    }).join('');

    const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Health Check Alert</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 640px; margin: 0 auto; padding: 20px;">
    <div style="background: #dc2626; padding: 24px; border-radius: 12px 12px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 22px;">My Voice Board — AI Health Check Failed</h1>
        <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0 0; font-size: 13px;">${escapeHtml(timestamp)}</p>
    </div>
    <div style="background: #ffffff; padding: 24px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px;">
        <p style="margin-top: 0; color: #374151;">
            The scheduled AI health check for <a href="${APP_URL}" style="color: #4f46e5;">${escapeHtml(APP_URL)}</a> detected a failure in: <strong>${escapeHtml(failedNames)}</strong>.
        </p>
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 14px;">
            <thead>
                <tr style="background: #f9fafb; text-align: left;">
                    <th style="padding: 10px 12px; border-bottom: 2px solid #e5e7eb;">Check</th>
                    <th style="padding: 10px 12px; border-bottom: 2px solid #e5e7eb;">Status</th>
                    <th style="padding: 10px 12px; border-bottom: 2px solid #e5e7eb;">Duration</th>
                    <th style="padding: 10px 12px; border-bottom: 2px solid #e5e7eb;">Details</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>
        <p style="font-size: 13px; color: #6b7280; margin-bottom: 0;">
            Check Vercel function logs for <code>operation: "ai_health_check"</code> for full stack traces.
        </p>
    </div>
</body>
</html>
    `;

    const results = await Promise.all(
        recipients.map(to =>
            sendEmail({
                to,
                subject: `🚨 My Voice Board AI health check failed (${failedNames})`,
                html,
            })
        )
    );

    return results.some(Boolean);
}

export interface ContentReportEmailParams {
    recipientEmail: string;
    targetType: 'board' | 'comment';
    boardId: string;
    boardName?: string;
    commentId?: string;
    commentExcerpt?: string;
    reason: string;
    details?: string;
    reporterId?: string | null;
}

/**
 * Send a moderation alert when a user reports a public board or comment.
 */
export async function sendContentReportEmail(params: ContentReportEmailParams): Promise<boolean> {
    const boardUrl = `${APP_URL}/board/${params.boardId}`;
    const adminUrl = `${APP_URL}/admin`;
    const typeLabel = params.targetType === 'board' ? 'Public Board' : 'Comment';

    const content = `
        <h2 style="margin-top: 0; color: #1f2937;">Content Report Received</h2>
        <p style="color: #4b5563;">
            A user has reported a <strong>${escapeHtml(typeLabel)}</strong> on My Voice Board.
        </p>
        <div style="background: #f9fafb; padding: 16px; border-radius: 12px; border: 1px solid #e5e7eb; margin: 20px 0; font-size: 14px;">
            <p style="margin: 0 0 8px 0;"><strong>Type:</strong> ${escapeHtml(typeLabel)}</p>
            <p style="margin: 0 0 8px 0;"><strong>Board:</strong> ${escapeHtml(params.boardName || params.boardId)} (<code>${escapeHtml(params.boardId)}</code>)</p>
            ${params.commentId ? `<p style="margin: 0 0 8px 0;"><strong>Comment ID:</strong> <code>${escapeHtml(params.commentId)}</code></p>` : ''}
            ${params.commentExcerpt ? `<p style="margin: 0 0 8px 0;"><strong>Comment:</strong> &ldquo;${escapeHtml(params.commentExcerpt)}&rdquo;</p>` : ''}
            <p style="margin: 0 0 8px 0;"><strong>Reason:</strong> ${escapeHtml(params.reason)}</p>
            ${params.details ? `<p style="margin: 0 0 8px 0;"><strong>Details:</strong> ${escapeHtml(params.details)}</p>` : ''}
            <p style="margin: 0;"><strong>Reporter:</strong> ${escapeHtml(params.reporterId || 'Anonymous visitor')}</p>
        </div>
        <div style="text-align: center; margin: 24px 0;">
            <a href="${boardUrl}" style="display: inline-block; background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); color: white; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-weight: 600; margin-right: 8px;">
                Inspect Board
            </a>
            <a href="${adminUrl}" style="display: inline-block; background: #1f2937; color: white; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-weight: 600;">
                Open Admin
            </a>
        </div>
    `;

    return sendEmail({
        to: params.recipientEmail,
        subject: `[Report] ${typeLabel} flagged: ${params.reason}`,
        html: emailWrapper(content),
    });
}

export interface ContactMessageEmailParams {
    recipientEmail: string;
    senderName?: string;
    senderEmail: string;
    topic: string;
    message: string;
    userId?: string | null;
}

/**
 * Send a contact form message to the site owner with Reply-To set to the sender.
 */
export async function sendContactMessageEmail(params: ContactMessageEmailParams): Promise<boolean> {
    const displayName = params.senderName?.trim() || 'A My Voice Board user';
    const formattedMessage = escapeHtml(params.message).replace(/\r?\n/g, '<br />');

    const content = `
        <h2 style="margin-top: 0; color: #1f2937;">New message from ${escapeHtml(displayName)}</h2>
        <div style="background: #f9fafb; padding: 16px; border-radius: 12px; border: 1px solid #e5e7eb; margin: 16px 0; font-size: 14px;">
            <p style="margin: 0 0 6px 0;"><strong>From:</strong> ${escapeHtml(displayName)} &lt;${escapeHtml(params.senderEmail)}&gt;</p>
            <p style="margin: 0 0 6px 0;"><strong>Topic:</strong> ${escapeHtml(params.topic)}</p>
            <p style="margin: 0;"><strong>Account:</strong> ${escapeHtml(params.userId || 'Visitor (not signed in)')}</p>
        </div>
        <div style="background: #ffffff; padding: 18px; border-radius: 12px; border: 1px solid #e5e7eb; margin: 20px 0; font-size: 15px; color: #1f2937;">
            ${formattedMessage}
        </div>
        <p style="font-size: 13px; color: #6b7280; margin-bottom: 0;">
            Hit <strong>Reply</strong> in your email client to respond directly to ${escapeHtml(params.senderEmail)}.
        </p>
    `;

    const footerHtml = `<p>Sent via the Contact page on <a href="${APP_URL}/contact" style="color: #6366f1;">My Voice Board</a>.</p>`;

    return sendEmail({
        to: params.recipientEmail,
        replyTo: params.senderEmail,
        subject: `[My Voice Board] ${params.topic} from ${displayName}`,
        html: emailWrapper(content, footerHtml),
    });
}

export interface BoardShareEmailParams {
    recipientEmail: string;
    sharerName: string;
    boardName: string;
    boardId: string;
    role: 'viewer' | 'editor';
    appUrl?: string;
}

/**
 * Send an invitation email when a user shares a board with a named individual.
 */
export async function sendBoardShareEmail(params: BoardShareEmailParams): Promise<boolean> {
    const baseUrl = (params.appUrl || APP_URL).replace(/\/+$/, '');
    // Route through /my-boards?open=<boardId> so signed-out recipients are guided cleanly
    // through Clerk sign-in/sign-up and then forwarded directly to the shared board.
    const openUrl = `${baseUrl}/my-boards?open=${encodeURIComponent(params.boardId)}`;
    const permissionLabel = params.role === 'editor'
        ? 'view, use, and edit'
        : 'view and use';

    const content = `
        <div style="text-align: center; margin-bottom: 24px;">
            <div style="font-size: 48px; margin-bottom: 12px;">🤝</div>
            <h2 style="margin: 0; color: #1f2937;">A board was shared with you</h2>
        </div>

        <p style="font-size: 16px; color: #4b5563;">
            <strong>${escapeHtml(params.sharerName)}</strong> invited you to <strong>${permissionLabel}</strong> the communication board <strong>&ldquo;${escapeHtml(params.boardName)}&rdquo;</strong> on My Voice Board.
        </p>

        <div style="background: #f3f4f6; border-radius: 12px; padding: 16px 20px; margin: 20px 0; font-size: 14px; color: #374151;">
            <p style="margin: 0 0 6px 0;"><strong>Board:</strong> ${escapeHtml(params.boardName)}</p>
            <p style="margin: 0;"><strong>Access level:</strong> ${params.role === 'editor' ? 'Full access (can view &amp; edit cards)' : 'Read-only (can view, use, copy &amp; comment)'}</p>
        </div>

        <div style="text-align: center; margin: 28px 0 20px 0;">
            <a href="${openUrl}" style="display: inline-block; background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); color: white; text-decoration: none; padding: 14px 28px; border-radius: 10px; font-weight: 600; font-size: 16px;">
                Open Shared Board
            </a>
        </div>

        <p style="font-size: 13px; color: #6b7280; margin-bottom: 0;">
            Sign in or create a free account using <strong>${escapeHtml(params.recipientEmail)}</strong> to access this board. It will also appear in the <strong>Shared with me</strong> section of My Boards.
        </p>
    `;

    const footerHtml = `
        <p>You're receiving this because ${escapeHtml(params.sharerName)} shared a board with your email on <a href="${baseUrl}" style="color: #6366f1;">My Voice Board</a>.</p>
    `;

    return sendEmail({
        to: params.recipientEmail,
        subject: `${params.sharerName} shared "${params.boardName}" with you on My Voice Board`,
        html: emailWrapper(content, footerHtml),
    });
}

// Check if email sending is available
export function isEmailConfigured(): boolean {
    return !!resend;
}
