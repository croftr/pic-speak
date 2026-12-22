import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import {
    getBoard,
    getBoardShareById,
    updateBoardShareRole,
    deleteBoardShare,
} from '@/lib/storage';
import { checkIsAdmin } from '@/lib/admin';
import { logger } from '@/lib/logger';
import { BoardShareRole } from '@/types';

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string; shareId: string }> }
) {
    const { userId } = await auth();
    if (!userId) {
        return new NextResponse('Unauthorized', { status: 401 });
    }

    const { id: boardId, shareId } = await params;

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
        const role = body.role;
        if (role !== 'viewer' && role !== 'editor') {
            return NextResponse.json({ error: 'Invalid role' }, { status: 400 });
        }

        const updated = await updateBoardShareRole(shareId, boardId, role as BoardShareRole);
        if (!updated) {
            return NextResponse.json({ error: 'Share not found' }, { status: 404 });
        }

        return NextResponse.json(updated);
    } catch (error) {
        logger.error('Failed to update board share', error, { boardId, shareId, userId });
        return NextResponse.json({ error: 'Failed to update share permissions' }, { status: 500 });
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string; shareId: string }> }
) {
    const { userId } = await auth();
    if (!userId) {
        return new NextResponse('Unauthorized', { status: 401 });
    }

    const { id: boardId, shareId } = await params;

    try {
        const [board, existingShare] = await Promise.all([
            getBoard(boardId),
            getBoardShareById(shareId),
        ]);

        if (!board || !existingShare || existingShare.boardId !== boardId) {
            return NextResponse.json({ error: 'Share not found' }, { status: 404 });
        }

        const isOwner = board.userId === userId;
        const isRecipient = existingShare.sharedWithUserId === userId;
        const isAdmin = !isOwner && !isRecipient ? await checkIsAdmin() : false;

        if (!isOwner && !isRecipient && !isAdmin) {
            return new NextResponse('Unauthorized', { status: 403 });
        }

        const deleted = await deleteBoardShare(shareId, boardId);
        if (!deleted) {
            return NextResponse.json({ error: 'Share not found' }, { status: 404 });
        }

        return new NextResponse(null, { status: 204 });
    } catch (error) {
        logger.error('Failed to delete board share', error, { boardId, shareId, userId });
        return NextResponse.json({ error: 'Failed to remove share' }, { status: 500 });
    }
}
