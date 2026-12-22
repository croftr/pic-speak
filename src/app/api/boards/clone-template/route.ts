import { NextResponse } from 'next/server';
import { auth, clerkClient } from '@clerk/nextjs/server';
import { addBoard, getCards, batchAddCards, getBoard, getUserBoardNames } from '@/lib/storage';
import { getBoardAccess } from '@/lib/board-access';
import { Board, Card } from '@/types';
import { getMaxBoardsPerUser, getMaxCardsPerBoard } from '@/lib/limits';
import { validateCoverImageUrl, validateStringLength } from '@/lib/validation';
import { getDefaultBoardName } from '@/lib/board-naming';

export async function POST(request: Request) {
    const { userId } = await auth();

    if (!userId) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const body = await request.json();
        const { templateBoardId, newBoardName, newBoardDesc, coverImageUrl } = body;

        if (!templateBoardId) {
            return NextResponse.json(
                { error: 'Template board ID is required' },
                { status: 400 }
            );
        }

        if (coverImageUrl) {
            const coverError = validateCoverImageUrl(coverImageUrl);
            if (coverError) {
                return NextResponse.json({ error: coverError }, { status: 400 });
            }
        }

        // Check board limit and gather existing names for default naming
        const maxBoards = await getMaxBoardsPerUser();
        const existingBoardNames = await getUserBoardNames(userId);
        if (existingBoardNames.length >= maxBoards) {
            return NextResponse.json(
                { error: `Maximum number of boards (${maxBoards}) reached` },
                { status: 403 }
            );
        }

        const rawName = typeof newBoardName === 'string' ? newBoardName.trim() : '';
        const resolvedName = rawName || getDefaultBoardName(existingBoardNames);

        const nameError = validateStringLength(resolvedName, 100, 'Board name');
        if (nameError) {
            return NextResponse.json({ error: nameError }, { status: 400 });
        }

        // Get template board to verify it exists
        const templateBoard = await getBoard(templateBoardId);
        if (!templateBoard) {
            return NextResponse.json(
                { error: 'Template board not found' },
                { status: 404 }
            );
        }

        // System templates, public boards, own boards, and boards shared with the user can be cloned
        const isOwnBoard = templateBoard.userId === userId;
        const access = templateBoard.userId === 'system'
            ? { canView: true }
            : await getBoardAccess(templateBoard, userId);
        if (!isOwnBoard && templateBoard.userId !== 'system' && !access.canView) {
            return NextResponse.json(
                { error: 'Template board not found' },
                { status: 404 }
            );
        }

        // Get all cards from template and check limit
        const maxCards = await getMaxCardsPerBoard();
        const templateCards = await getCards(templateBoardId);
        if (templateCards.length > maxCards) {
            return NextResponse.json(
                { error: `Template has too many cards (${templateCards.length}). Max allowed is ${maxCards}.` },
                { status: 403 }
            );
        }

        // Fetch user info from Clerk
        let creatorName: string | undefined;
        let creatorImageUrl: string | undefined;
        try {
            const client = await clerkClient();
            const user = await client.users.getUser(userId);
            creatorName = user.fullName || user.firstName || user.username || undefined;
            creatorImageUrl = user.imageUrl || undefined;
        } catch (error) {
            console.error('Error fetching user from Clerk:', error);
        }

        // Create new board
        const newBoardId = crypto.randomUUID();
        const newBoard: Board = {
            id: newBoardId,
            userId,
            name: resolvedName,
            description: newBoardDesc || `Based on ${templateBoard.name}`,
            createdAt: new Date().toISOString(),
            isPublic: false,
            creatorName,
            creatorImageUrl,
            coverImageUrl: coverImageUrl || undefined
        };

        await addBoard(newBoard);

        // Clone all cards to new board, preserving their original order
        // Mark non-template cards with sourceBoardId so they can be identified as inherited
        const cardsToInsert: Card[] = templateCards.map(templateCard => ({
            ...templateCard,
            id: crypto.randomUUID(),
            boardId: newBoardId,
            // Template cards keep their templateKey, regular cards get sourceBoardId
            // sourceBoardId marks cards as inherited from a public board (cannot edit, can delete).
            // Duplicating your own board keeps each card's existing flags so your own
            // cards stay fully editable in the copy.
            sourceBoardId: isOwnBoard
                ? templateCard.sourceBoardId
                : (templateCard.templateKey ? undefined : templateBoardId),
        }));

        if (cardsToInsert.length > 0) {
            await batchAddCards(cardsToInsert, true); // preserveOrder = true
        }

        return NextResponse.json({
            board: newBoard,
            cardCount: templateCards.length
        }, { status: 201 });
    } catch (error) {
        console.error('Error cloning template board:', error);
        return NextResponse.json(
            { error: 'Failed to clone template board' },
            { status: 500 }
        );
    }
}
