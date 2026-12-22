import { auth } from '@clerk/nextjs/server';
import { getBoards, getPublicBoards, getSharedBoardsForUser } from '@/lib/storage';
import { syncPendingSharesForUser } from '@/lib/board-access';
import { Board, BoardShareRole } from '@/types';
import MyBoardsClient from '@/components/MyBoardsClient';
import { redirect } from 'next/navigation';

interface MyBoardsPageProps {
    searchParams: Promise<{ open?: string }>;
}

async function getTemplateBoards(): Promise<Board[]> {
    // Fetch template boards (system user)
    return getBoards('system');
}

async function fetchPublicBoards(): Promise<Board[]> {
    // Fetch all public boards that can be used as templates
    return getPublicBoards();
}

export default async function MyBoardsPage({ searchParams }: MyBoardsPageProps) {
    const { userId } = await auth();

    if (!userId) {
        redirect('/');
    }

    // Link any pending email-based shares to this Clerk user first
    await syncPendingSharesForUser(userId).catch(() => 0);

    // If arriving from a share invitation email (?open=<boardId>), forward directly to the board
    const params = await searchParams;
    if (params?.open && /^[a-zA-Z0-9_-]{1,100}$/.test(params.open)) {
        redirect(`/board/${params.open}`);
    }

    // Fetch data on server in parallel. The user's own boards must load or the
    // page errors (an empty list looks like data loss); shared, template, and
    // public boards are supplementary.
    const [userBoards, sharedBoards, templateBoards, publicBoards] = await Promise.all([
        getBoards(userId),
        getSharedBoardsForUser(userId).catch((): (Board & { shareId: string; sharedRole: BoardShareRole })[] => []),
        getTemplateBoards().catch(() => []),
        fetchPublicBoards().catch(() => [])
    ]);

    return <MyBoardsClient
        initialBoards={userBoards}
        initialSharedBoards={sharedBoards}
        initialTemplateBoards={templateBoards}
        initialPublicBoards={publicBoards}
    />;
}
