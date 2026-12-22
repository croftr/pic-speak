import { NextResponse } from 'next/server';
import { auth, clerkClient } from '@clerk/nextjs/server';
import {
    getBoard,
    getBoardShares,
    getBoardShareCount,
    addOrUpdateBoardShare,
    updateBoard,
} from '@/lib/storage';
import { checkIsAdmin } from '@/lib/admin';
import { rateLimit } from '@/lib/rate-limit';
import { sendBoardShareEmail } from '@/lib/email';
import { logger } from '@/lib/logger';
import { BoardShareRole } from '@/types';

const MAX_SHARES_PER_BOARD = 25;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { userId } = await auth();
    if (!userId) {
        return new NextResponse('Unauthorized', { status: 401 });
    }

    const { id: boardId } = await params;

    try {
        const board = await getBoard(boardId);
        if (!board) {
            return NextResponse.json({ error: 'Board not found' }, { status: 404 });
        }

        const isOwner = board.userId === userId;
        const isAdmin = !isOwner ? await checkIsAdmin() : false;
        if (!isOwner && !isAdmin) {
            return new NextResponse('Unauthorized', { status: 403 });
        }

        const shares = await getBoardShares(boardId);
        return NextResponse.json(shares, {
            headers: {
                'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
            },
        });
    } catch (error) {
        logger.error('Failed to get board shares', error, { boardId, userId });
        return NextResponse.json({ error: 'Failed to load shares' }, { status: 500 });
    }
}

export async function POST(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { userId } = await auth();
    if (!userId) {
        return new NextResponse('Unauthorized', { status: 401 });
    }

    // Rate limit: 10 share invites per minute per user
    const limited = await rateLimit(userId, 'board_share', 10, 60_000);
    if (limited) return limited;

    const { id: boardId } = await params;

    if (boardId.startsWith('starter-')) {
        return NextResponse.json({ error: 'Starter boards are already public and cannot be shared individually' }, { status: 400 });
    }

    try {
        const board = await getBoard(boardId);
        if (!board) {
            return NextResponse.json({ error: 'Board not found' }, { status: 404 });
        }

        const isOwner = board.userId === userId;
        const isAdmin = !isOwner ? await checkIsAdmin() : false;
        if (!isOwner && !isAdmin) {
            return new NextResponse('Unauthorized', { status: 403 });
        }

        const body = await request.json();
        const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        const rawRole = body.role === 'editor' ? 'editor' : 'viewer';
        const role: BoardShareRole = rawRole;

        if (!rawEmail || rawEmail.length > 254 || !EMAIL_REGEX.test(rawEmail)) {
            return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 });
        }

        // Fetch sharer info from Clerk (for self-share check, sharer display name, and ownerEmail capture)
        const client = await clerkClient();
        let sharerName = board.creatorName || 'Someone';
        let sharerEmails: string[] = [];
        try {
            const sharer = await client.users.getUser(userId);
            sharerName = sharer.fullName || sharer.firstName || sharer.username || sharerName;
            sharerEmails = sharer.emailAddresses.map(e => e.emailAddress.trim().toLowerCase());

            // Capture ownerEmail on the board if missing so comment/like notifications work on shared boards
            if (isOwner && !board.ownerEmail && sharer.emailAddresses?.[0]?.emailAddress) {
                await updateBoard({
                    ...board,
                    ownerEmail: sharer.emailAddresses[0].emailAddress,
                }).catch(err => logger.warn('Failed to backfill ownerEmail on share', { boardId, err }));
            }
        } catch (error) {
            logger.warn('Failed to fetch sharer info from Clerk', { userId, error });
        }

        if (isOwner && sharerEmails.includes(rawEmail)) {
            return NextResponse.json({ error: 'You already own this board' }, { status: 400 });
        }

        // Enforce per-board share limit (only when adding a new share)
        const existingShares = await getBoardShares(boardId);
        const alreadyShared = existingShares.some(s => s.sharedWithEmail.toLowerCase() === rawEmail);
        if (!alreadyShared) {
            const shareCount = await getBoardShareCount(boardId);
            if (shareCount >= MAX_SHARES_PER_BOARD) {
                return NextResponse.json(
                    { error: `Maximum of ${MAX_SHARES_PER_BOARD} people per board reached` },
                    { status: 403 }
                );
            }
        }

        // Pre-link Clerk userId if a user with this verified email already exists
        let sharedWithUserId: string | undefined;
        try {
            const matchedUsers = await client.users.getUserList({ emailAddress: [rawEmail], limit: 5 });
            const verifiedMatch = matchedUsers.data.find(u =>
                u.emailAddresses.some(
                    e => e.emailAddress.trim().toLowerCase() === rawEmail && e.verification?.status === 'verified'
                )
            );
            if (verifiedMatch) {
                if (verifiedMatch.id === board.userId) {
                    return NextResponse.json({ error: 'That person already owns this board' }, { status: 400 });
                }
                sharedWithUserId = verifiedMatch.id;
            }
        } catch (error) {
            logger.warn('Failed to look up recipient in Clerk; share will link on sign-in', { boardId, error });
        }

        const { share, created } = await addOrUpdateBoardShare({
            boardId,
            sharedWithEmail: rawEmail,
            sharedWithUserId,
            role,
            sharedByUserId: userId,
        });

        // Send email invitation (best-effort; don't fail the share if email isn't configured)
        let emailSent = false;
        if (created) {
            emailSent = await sendBoardShareEmail({
                recipientEmail: rawEmail,
                sharerName,
                boardName: board.name,
                boardId,
                role,
            }).catch(err => {
                logger.error('Failed to send board share email', err, { boardId });
                return false;
            });
        }

        return NextResponse.json(
            { share, created, emailSent },
            { status: created ? 201 : 200 }
        );
    } catch (error) {
        logger.error('Failed to add board share', error, { boardId, userId });
        return NextResponse.json({ error: 'Failed to share board' }, { status: 500 });
    }
}
