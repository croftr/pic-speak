import { NextResponse } from 'next/server';
import { auth, clerkClient } from '@clerk/nextjs/server';
import { del } from '@vercel/blob';
import { checkIsAdmin } from '@/lib/admin';
import { deleteAllUserData, getBlobUrlsStillInUse } from '@/lib/storage';
import { logger } from '@/lib/logger';

export async function GET() {
    const { userId } = await auth();

    if (!userId) {
        return NextResponse.json({ userId: null, isAdmin: false });
    }

    const isAdmin = await checkIsAdmin();

    return NextResponse.json({ userId, isAdmin }, {
        headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate'
        }
    });
}

export async function DELETE() {
    const { userId } = await auth();

    if (!userId) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const candidateBlobUrls = await deleteAllUserData(userId);

        const client = await clerkClient();
        await client.users.deleteUser(userId);

        // Clean up orphaned blobs in the background (skip any still referenced by cloned cards)
        if (candidateBlobUrls.length > 0) {
            getBlobUrlsStillInUse(candidateBlobUrls)
                .then(inUse => {
                    const orphaned = candidateBlobUrls.filter(url => !inUse.has(url));
                    return orphaned.length > 0 ? del(orphaned) : undefined;
                })
                .catch(err => {
                    logger.error('Failed to clean up user blobs after account deletion', err, {
                        userId,
                        urlCount: candidateBlobUrls.length,
                    });
                });
        }

        logger.info('Account deleted by user', { userId });
        return NextResponse.json({ success: true });
    } catch (error) {
        logger.error('Failed to delete user account', error, { userId });
        return NextResponse.json(
            { error: 'Failed to delete account. Please try again or contact support.' },
            { status: 500 }
        );
    }
}
