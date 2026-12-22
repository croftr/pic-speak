import { auth } from '@clerk/nextjs/server';
import { getBoard, getCards } from '@/lib/storage';
import { getBoardAccess } from '@/lib/board-access';
import PrintBoardClient from '@/components/PrintBoardClient';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

interface PrintPageProps {
    params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PrintPageProps): Promise<Metadata> {
    const { id } = await params;
    // Metadata is best-effort — a DB error here shouldn't fail the request
    const board = await getBoard(id).catch(() => undefined);

    return {
        title: board ? `Print ${board.name} - My Voice Board` : 'Print Board - My Voice Board',
        robots: { index: false },
    };
}

export default async function PrintBoardPage({ params }: PrintPageProps) {
    const { id } = await params;

    const [authResult, board] = await Promise.all([
        auth(),
        getBoard(id)
    ]);

    const { userId } = authResult;

    if (!board) {
        notFound();
    }

    // Same access rule as the board page: owner, shared user, admin, or public, otherwise 404
    const access = await getBoardAccess(board, userId);
    if (!access.canView) {
        notFound();
    }

    const cards = await getCards(id);

    return <PrintBoardClient board={board} cards={cards} />;
}
