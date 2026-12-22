import { clerkClient } from '@clerk/nextjs/server';
import { Board, BoardAccessRole } from '@/types';
import {
    getBoardShareForUserId,
    hasPendingSharesForBoard,
    linkPendingSharesForUser,
} from '@/lib/storage';
import { isAdmin as checkIsAdmin } from '@/lib/admin';
import { logger } from '@/lib/logger';

export interface BoardAccessResult {
    role: BoardAccessRole;
    canView: boolean;
    canEdit: boolean;
    isOwner: boolean;
    isAdmin: boolean;
    isShared: boolean;
}

const NO_ACCESS: BoardAccessResult = {
    role: 'none',
    canView: false,
    canEdit: false,
    isOwner: false,
    isAdmin: false,
    isShared: false,
};

/**
 * Fetches verified email addresses for a Clerk user.
 * Only verified emails are used to claim pending email-based shares.
 */
export async function getVerifiedUserEmails(userId: string): Promise<string[]> {
    try {
        const client = await clerkClient();
        const user = await client.users.getUser(userId);
        return user.emailAddresses
            .filter(e => e.verification?.status === 'verified')
            .map(e => e.emailAddress.trim().toLowerCase());
    } catch (error) {
        logger.error('Failed to fetch verified user emails from Clerk', error, { userId });
        return [];
    }
}

/**
 * Links any pending email-based shares for the given Clerk user.
 * Safe to call on /my-boards load so newly signed-up recipients immediately see shared boards.
 */
export async function syncPendingSharesForUser(userId: string): Promise<number> {
    const verifiedEmails = await getVerifiedUserEmails(userId);
    if (verifiedEmails.length === 0) return 0;
    return linkPendingSharesForUser(userId, verifiedEmails);
}

/**
 * Centralized board authorization helper.
 *
 * Precedence:
 *  1. Owner -> full access (0 extra DB/Clerk calls)
 *  2. Direct user share (or lazily-linked pending email share) -> 'viewer' or 'editor'
 *  3. Public board -> 'viewer' (unless admin)
 *  4. Admin -> full access (Clerk check only run when needed)
 */
export async function getBoardAccess(
    board: Board | undefined,
    userId: string | null | undefined,
    options: { checkAdmin?: boolean } = {}
): Promise<BoardAccessResult> {
    if (!board) return NO_ACCESS;

    const isStarter = board.id.startsWith('starter-');

    // 1. Owner fast path
    if (userId && board.userId === userId) {
        return {
            role: 'owner',
            canView: true,
            canEdit: !isStarter,
            isOwner: true,
            isAdmin: false,
            isShared: false,
        };
    }

    // 2. Named individual share check (only for signed-in non-owners on non-starter boards)
    if (userId && !isStarter) {
        let share = await getBoardShareForUserId(board.id, userId);

        // If no direct userId share, check whether this board has any pending email shares.
        // Only call Clerk if there is actually a pending share to match!
        if (!share) {
            const hasPending = await hasPendingSharesForBoard(board.id);
            if (hasPending) {
                const linked = await syncPendingSharesForUser(userId);
                if (linked > 0) {
                    share = await getBoardShareForUserId(board.id, userId);
                }
            }
        }

        if (share) {
            const canEdit = share.role === 'editor';
            return {
                role: share.role,
                canView: true,
                canEdit,
                isOwner: false,
                isAdmin: false,
                isShared: true,
            };
        }
    }

    // 3. Admin check (only when requested or when board is not public)
    const shouldCheckAdmin = options.checkAdmin ?? !board.isPublic;
    if (userId && shouldCheckAdmin) {
        const admin = await checkIsAdmin();
        if (admin) {
            return {
                role: 'admin',
                canView: true,
                canEdit: !isStarter,
                isOwner: false,
                isAdmin: true,
                isShared: false,
            };
        }
    }

    // 4. Public board fallback
    if (board.isPublic) {
        return {
            role: 'viewer',
            canView: true,
            canEdit: false,
            isOwner: false,
            isAdmin: false,
            isShared: false,
        };
    }

    return NO_ACCESS;
}
