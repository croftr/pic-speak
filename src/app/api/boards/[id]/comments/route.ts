import { NextResponse } from 'next/server';
import { auth, currentUser } from '@clerk/nextjs/server';
import { addComment, getCommentsByBoard, getBoard, getBoardCommentCount } from '@/lib/storage';
import { getBoardAccess } from '@/lib/board-access';
import { sendCommentNotification } from '@/lib/email';
import { rateLimit } from '@/lib/rate-limit';
import { validateStringLength } from '@/lib/validation';
import { logger } from '@/lib/logger';

// Get all comments for a board
export async function GET(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id: boardId } = await context.params;
        const [board, authResult] = await Promise.all([getBoard(boardId), auth()]);
        if (!board) {
            return NextResponse.json({ error: 'Board not found' }, { status: 404 });
        }

        const access = await getBoardAccess(board, authResult.userId);
        if (!access.canView) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const comments = await getCommentsByBoard(boardId);

        return NextResponse.json(comments);
    } catch (error) {
        logger.error('Error fetching comments', error);
        return NextResponse.json(
            { error: 'Failed to fetch comments' },
            { status: 500 }
        );
    }
}

// Add a comment
export async function POST(
    request: Request,
    context: { params: Promise<{ id: string }> }
) {
    const { userId } = await auth();
    if (!userId) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    // Rate limit: 5 comments per minute per user
    const limited = await rateLimit(userId, 'comment', 5, 60_000);
    if (limited) return limited;

    try {
        const { id: boardId } = await context.params;
        const body = await request.json();
        const { content } = body;

        if (!content || content.trim().length === 0) {
            return NextResponse.json(
                { error: 'Comment content is required' },
                { status: 400 }
            );
        }

        const contentError = validateStringLength(content.trim(), 1000, 'Comment');
        if (contentError) {
            return NextResponse.json({ error: contentError }, { status: 400 });
        }

        // Verify board exists and is accessible (public, shared with user, owner, or admin)
        const board = await getBoard(boardId);
        if (!board) {
            return NextResponse.json({ error: 'Board not found' }, { status: 404 });
        }
        const access = await getBoardAccess(board, userId);
        if (!access.canView) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        // Get user details from Clerk
        const user = await currentUser();
        const commenterName = user?.fullName || user?.firstName || 'Anonymous';
        const commenterImageUrl = user?.imageUrl;

        const comment = await addComment(
            boardId,
            userId,
            content.trim(),
            commenterName,
            commenterImageUrl
        );

        // Send email notification to board owner (async, don't await)
        if (board.ownerEmail && board.emailNotificationsEnabled && board.userId !== userId) {
            // Don't notify if user comments on their own board
            const commentCount = await getBoardCommentCount(boardId);
            logger.info('Attempting to send comment email notification', { boardName: board.name, boardId });
            sendCommentNotification(
                board.ownerEmail,
                board.name,
                boardId,
                commenterName,
                content.trim(),
                commentCount
            )
                .then(success => {
                    if (success) {
                        logger.info('Comment email sent successfully', { boardId });
                    } else {
                        logger.warn('Comment email send returned false - check Resend configuration', { boardId });
                    }
                })
                .catch(err => logger.error('Failed to send comment notification', err, { boardId }));
        } else {
            // Log why notification was skipped
            logger.debug('Comment email notification skipped', {
                hasOwnerEmail: !!board?.ownerEmail,
                emailNotificationsEnabled: board?.emailNotificationsEnabled,
                isSameUser: board?.userId === userId
            });
        }

        return NextResponse.json(comment, { status: 201 });
    } catch (error) {
        logger.error('Error adding comment', error);
        return NextResponse.json(
            { error: 'Failed to add comment' },
            { status: 500 }
        );
    }
}
