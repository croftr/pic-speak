import { auth } from '@clerk/nextjs/server';
import { getBoard, getCards, getBoardShareCount } from '@/lib/storage';
import { getBoardAccess } from '@/lib/board-access';
import BoardClient from '@/components/BoardClient';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

interface BoardPageProps {
    params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: BoardPageProps): Promise<Metadata> {
    const { id } = await params;
    // Metadata is best-effort — a DB error here shouldn't fail the request
    const board = await getBoard(id).catch(() => undefined);

    if (!board || !board.isPublic) {
        return {
            title: 'Board - My Voice Board',
        };
    }

    const title = `${board.name} - My Voice Board`;
    const description = board.description || `${board.name} - a communication board on My Voice Board`;
    const ogImage = board.coverImageUrl || board.fallbackCoverImageUrl;

    return {
        title,
        description,
        alternates: {
            canonical: `/board/${id}`,
        },
        openGraph: {
            title: board.name,
            description,
            ...(ogImage ? { images: [ogImage] } : {}),
        },
        twitter: {
            card: 'summary_large_image',
            title: board.name,
            description,
            ...(ogImage ? { images: [ogImage] } : {}),
        }
    };
}

export default async function BoardPage({ params }: BoardPageProps) {
    const { id } = await params;

    // Fetch authentication and board data in parallel
    const [authResult, board] = await Promise.all([
        auth(),
        getBoard(id)
    ]);

    const { userId } = authResult;

    // Check if board exists
    if (!board) {
        notFound();
    }

    const access = await getBoardAccess(board, userId, { checkAdmin: true });

    // Check if user has access to board (public, shared, owner, or admin)
    // Return 404 rather than redirecting: redirecting unauthenticated crawlers
    // to the robots-disallowed /my-boards page causes "Redirect error" in Google
    // Search Console. A 404 is handled cleanly by crawlers.
    if (!access.canView) {
        notFound();
    }

    // Fetch cards and share count (for owners/admins) in parallel
    const [cards, shareCount] = await Promise.all([
        getCards(id),
        access.isOwner || access.isAdmin ? getBoardShareCount(id) : Promise.resolve(0),
    ]);

    return (
        <BoardClient
            boardId={id}
            initialBoard={board}
            initialCards={cards}
            initialIsOwner={access.isOwner}
            initialIsAdmin={access.isAdmin}
            initialAccessRole={access.role}
            initialIsShared={access.isShared}
            initialShareCount={shareCount}
        />
    );
}
