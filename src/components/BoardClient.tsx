'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Card, Board, BoardAccessRole } from '@/types';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { useSettings } from '@/contexts/SettingsContext';
import { Plus, Sparkles, Loader2, Flag } from 'lucide-react';
import { SignInButton, useAuth } from '@clerk/nextjs';

import { useBoardCards } from '@/hooks/useBoardCards';
import { useAudioPreload } from '@/hooks/useAudioPreload';
import { buildBoardExport, downloadBoardExport } from '@/lib/board-export';
import { useLockEffects } from '@/hooks/useLockEffects';
import { useLockMode } from '@/contexts/LockModeContext';
import { useSentenceBuilder } from '@/hooks/useSentenceBuilder';
import BoardToolbar from '@/components/board/BoardToolbar';
import LockedBar from '@/components/lock/LockedBar';
import CardGrid from '@/components/board/CardGrid';
import BoardFilter from '@/components/board/BoardFilter';
import SentenceStrip from '@/components/sentence/SentenceStrip';

// Dynamically import heavy components
const AddCardModal = dynamic(() => import('@/components/AddCardModal'), {
    loading: () => null
});
const MoveCopyCardModal = dynamic(() => import('@/components/MoveCopyCardModal'), {
    loading: () => null
});
const LikeButton = dynamic(() => import('@/components/LikeButton'), {
    loading: () => <div className="w-16 h-16 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse" />
});
const CommentsSection = dynamic(() => import('@/components/CommentsSection'), {
    loading: () => <div className="space-y-4"><div className="h-24 bg-gray-200 dark:bg-gray-700 rounded-xl animate-pulse" /></div>
});
const ConfirmDialog = dynamic(() => import('@/components/ConfirmDialog'), {
    loading: () => null
});
const MergeBoardModal = dynamic(() => import('@/components/MergeBoardModal'), {
    loading: () => null
});
const BoardCoverPicker = dynamic(() => import('@/components/BoardCoverPicker'), {
    loading: () => null
});
const ReportModal = dynamic(() => import('@/components/ReportModal'), {
    loading: () => null
});
const ShareBoardModal = dynamic(() => import('@/components/ShareBoardModal'), {
    loading: () => null
});

interface BoardClientProps {
    boardId: string;
    initialBoard: Board;
    initialCards: Card[];
    initialIsOwner: boolean;
    initialIsAdmin: boolean;
    initialAccessRole?: BoardAccessRole;
    initialIsShared?: boolean;
    initialShareCount?: number;
}

export default function BoardClient({
    boardId,
    initialBoard,
    initialCards,
    initialIsOwner,
    initialIsAdmin,
    initialAccessRole,
    initialIsShared = false,
    initialShareCount = 0,
}: BoardClientProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const requestedEdit = searchParams.get('edit') === 'true';
    const { cardSize: userCardSize } = useSettings();
    const { lockedBoardId, lock } = useLockMode();
    const isLocked = lockedBoardId === boardId;
    useLockEffects(isLocked, boardId);

    // Custom hook for card operations
    const {
        cards,
        handleCardAdded,
        handleCardUpdated,
        handleDeleteCard,
        handleDragEnd,
        handleMoveCopySuccess,
        handleMergeComplete
    } = useBoardCards(initialCards, boardId);

    // Warm all card audio so taps speak instantly and work offline
    useAudioPreload(cards);

    // Sentence builder mode — persisted per board like lock mode so a
    // pull-to-refresh in a kiosk session doesn't drop it.
    const sentenceModeKey = `mvb:sentence-mode:${boardId}`;
    const [sentenceMode, setSentenceMode] = useState(false);
    const sentenceBuilder = useSentenceBuilder();

    useEffect(() => {
        const stored = sessionStorage.getItem(sentenceModeKey);
        if (stored === 'true') {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrating mode from sessionStorage after mount (SSR-safe pattern)
            setSentenceMode(true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const toggleSentenceMode = () => {
        setSentenceMode(prev => {
            const next = !prev;
            if (next) {
                sessionStorage.setItem(sentenceModeKey, 'true');
            } else {
                sessionStorage.removeItem(sentenceModeKey);
                sentenceBuilder.clear();
            }
            return next;
        });
    };

    const [board, setBoard] = useState<Board>(initialBoard);
    const [isOwner] = useState(initialIsOwner);
    const [isAdmin] = useState(initialIsAdmin);
    const [shareCount, setShareCount] = useState(initialShareCount);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);

    // UI State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isBatchMode, setIsBatchMode] = useState(false);
    const [isMoveCopyModalOpen, setIsMoveCopyModalOpen] = useState(false);
    const [moveCopyCard, setMoveCopyCard] = useState<Card | null>(null);
    const [editingCard, setEditingCard] = useState<Card | null>(null);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isMergeBoardModalOpen, setIsMergeBoardModalOpen] = useState(false);
    const [isReportModalOpen, setIsReportModalOpen] = useState(false);

    // Edit states
    const [editName, setEditName] = useState(initialBoard.name);
    const [editDesc, setEditDesc] = useState(initialBoard.description || '');
    const [isPublic, setIsPublic] = useState(initialBoard.isPublic || false);
    const [editCover, setEditCover] = useState<string | null>(initialBoard.coverImageUrl ?? null);
    const [isCoverPickerOpen, setIsCoverPickerOpen] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    // Search/Filter state
    const [searchTerm, setSearchTerm] = useState('');
    const [categoryFilter, setCategoryFilter] = useState<string>('All');

    // Share button state
    const [isCopied, setIsCopied] = useState(false);

    // Export state
    const [isExporting, setIsExporting] = useState(false);

    // Clone template / public board state
    const { isSignedIn } = useAuth();
    const [isCloningBoard, setIsCloningBoard] = useState(false);

    // Computed
    const isStarterBoard = boardId.startsWith('starter-');
    const isSharedEditor = initialIsShared && initialAccessRole === 'editor';
    const canManageSharing = (isOwner || isAdmin) && !isStarterBoard;
    const canEditBoard = (isOwner || isAdmin || isSharedEditor) && !isStarterBoard;
    const isEditing = !isLocked && requestedEdit && canEditBoard;
    const cardSize = isEditing ? 'large' : userCardSize;
    const sentenceActive = sentenceMode && !isEditing;

    const handleCloneCurrentBoard = async () => {
        if (isCloningBoard) return;
        setIsCloningBoard(true);
        const targetName = boardId === 'starter-template'
            ? undefined
            : isStarterBoard
                ? board.name
                : `${board.name} copy`;
        try {
            const res = await fetch('/api/boards/clone-template', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    templateBoardId: board.id,
                    newBoardName: targetName,
                    newBoardDesc: board.description || '',
                    coverImageUrl: board.coverImageUrl || undefined,
                }),
            });

            if (res.ok) {
                const { board: newBoard, cardCount } = await res.json();
                toast.success(`Created "${newBoard.name}" with ${cardCount} cards — make it your own!`);
                router.push(`/board/${newBoard.id}?edit=true`);
                return;
            }
            const errData = await res.json().catch(() => null);
            toast.error(errData?.error || 'Failed to copy board');
        } catch (error) {
            console.error(error);
            toast.error('Failed to copy board');
        } finally {
            setIsCloningBoard(false);
        }
    };

    const handleRememberCloneBeforeSignIn = () => {
        try {
            const targetName = boardId === 'starter-template'
                ? undefined
                : isStarterBoard
                    ? board.name
                    : `${board.name} copy`;
            sessionStorage.setItem(
                'mvb:pending-clone',
                JSON.stringify({
                    templateBoardId: board.id,
                    newBoardName: targetName,
                    newBoardDesc: board.description || '',
                    coverImageUrl: board.coverImageUrl || undefined,
                })
            );
        } catch {
            // sessionStorage unavailable
        }
    };

    // Entering edit mode clears the strip — avoids stale card copies after edits/deletes.
    useEffect(() => {
        if (isEditing) {
            sentenceBuilder.clear();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isEditing]);

    const handleCardActivate = (card: Card) => {
        if (!sentenceActive) return;
        const added = sentenceBuilder.addCard(card);
        if (!added) {
            toast.error('Sentence is full — press play or clear');
        }
    };

    // Filter logic
    const normalizeCategory = (cat: string) => cat.trim().toLowerCase().replace(/^\w/, c => c.toUpperCase());

    const filteredCards = cards.filter(card => {
        const matchesSearch = card.label.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesCategory = categoryFilter === 'All' || (card.category ? normalizeCategory(card.category) === categoryFilter : false);
        return matchesSearch && matchesCategory;
    });

    // Handlers
    const handleEditCard = (card: Card) => {
        setEditingCard(card);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingCard(null);
        setIsBatchMode(false);
    };

    const handleBatchUpload = () => {
        setIsBatchMode(true);
        setIsModalOpen(true);
    };

    const handleMoveCopyCard = (card: Card) => {
        setMoveCopyCard(card);
        setIsMoveCopyModalOpen(true);
    };

    const onMoveCopySuccessWrapper = (action: 'move' | 'copy') => {
        if (moveCopyCard) {
            handleMoveCopySuccess(action, moveCopyCard.id);
        }
        setIsMoveCopyModalOpen(false);
        setMoveCopyCard(null);
    };

    const onMergeCompleteWrapper = (addedCards: Card[]) => {
        handleMergeComplete(addedCards);
        setIsMergeBoardModalOpen(false);
    };

    const handleSaveBoard = async () => {
        if (!board) return;
        setIsSaving(true);
        try {
            const res = await fetch(`/api/boards/${board.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: editName,
                    description: editDesc,
                    isPublic: isPublic,
                    coverImageUrl: editCover ?? '' // empty string clears the cover
                })
            });

            if (res.ok) {
                const updated = await res.json();
                setBoard(updated);
                toast.success('Board updated successfully!');
                router.push(`/board/${board.id}`);
            } else {
                toast.error('Failed to update board');
            }
        } catch (error) {
            console.error(error);
            toast.error('Failed to update board');
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteBoard = async () => {
        if (!board) return;

        try {
            const res = await fetch(`/api/boards/${board.id}`, {
                method: 'DELETE'
            });

            if (res.ok) {
                toast.success('Board deleted successfully');
                router.push('/my-boards');
            } else {
                toast.error('Failed to delete board');
            }
        } catch (error) {
            console.error(error);
            toast.error('Failed to delete board');
        }
    };

    const handleExport = async () => {
        if (isExporting) return;
        setIsExporting(true);
        toast.loading('Preparing backup file...', { id: 'board-export' });
        try {
            const exportFile = await buildBoardExport(board, cards, (done, total) => {
                toast.loading(`Packing card ${done} of ${total}...`, { id: 'board-export' });
            });
            downloadBoardExport(exportFile);
            toast.success('Board exported — keep the file somewhere safe!', { id: 'board-export' });
        } catch (error) {
            console.error('Export failed:', error);
            toast.error('Failed to export board. Please try again.', { id: 'board-export' });
        } finally {
            setIsExporting(false);
        }
    };

    const handleTogglePublicFromShareModal = async (nextPublic: boolean) => {
        if (!board) return;
        try {
            const res = await fetch(`/api/boards/${board.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isPublic: nextPublic }),
            });
            if (res.ok) {
                const updated = await res.json();
                setBoard(updated);
                setIsPublic(nextPublic);
                toast.success(nextPublic ? 'Board is now public' : 'Board is now private');
            } else {
                toast.error('Failed to update board visibility');
            }
        } catch (error) {
            console.error(error);
            toast.error('Failed to update board visibility');
        }
    };

    const handleShare = async () => {
        if (!board) return;

        const baseUrl = window.location.origin;
        const shareUrl = `${baseUrl}/board/${board.id}`;

        if (navigator.share) {
            try {
                await navigator.share({
                    title: board.name,
                    text: board.description || `Check out this communication board: ${board.name}`,
                    url: shareUrl,
                });
                return;
            } catch (error) {
                if ((error as Error).name === 'AbortError') {
                    return;
                }
            }
        }

        try {
            await navigator.clipboard.writeText(shareUrl);
            setIsCopied(true);
            toast.success('Board link copied to clipboard!');
            setTimeout(() => setIsCopied(false), 2000);
        } catch (error) {
            console.error('Failed to copy to clipboard:', error);
            toast.error('Failed to copy link');
        }
    };

    // Existing categories calculation for AddCardModal
    const existingCategories = [...new Set(cards.map(c => c.category).filter((c): c is string => !!c).map(normalizeCategory))];

    return (
        <main className={`min-h-screen p-2 sm:p-4 md:p-8 relative ${isEditing ? 'pb-28 sm:pb-32' : sentenceActive ? 'pb-36 sm:pb-40' : 'pb-8'}`}>
            {isLocked ? (
                <LockedBar
                    boardName={board.name}
                    sentenceMode={sentenceMode}
                    onToggleSentenceMode={toggleSentenceMode}
                />
            ) : (
                <BoardToolbar
                    board={board}
                    isEditing={isEditing}
                    canManageSharing={canManageSharing}
                    canEditBoard={canEditBoard}
                    canDeleteBoard={canManageSharing}
                    shareCount={shareCount}
                    editName={editName}
                    setEditName={setEditName}
                    editDesc={editDesc}
                    setEditDesc={setEditDesc}
                    isPublic={isPublic}
                    setIsPublic={setIsPublic}
                    isSaving={isSaving}
                    onSave={handleSaveBoard}
                    onDelete={() => setIsDeleteDialogOpen(true)}
                    onShare={handleShare}
                    onOpenShareModal={canManageSharing ? () => setIsShareModalOpen(true) : undefined}
                    isCopied={isCopied}
                    onBatchUpload={handleBatchUpload}
                    onMergeBoard={() => setIsMergeBoardModalOpen(true)}
                    onExport={handleExport}
                    isExporting={isExporting}
                    onLock={() => lock(boardId)}
                    coverImageUrl={editCover}
                    fallbackCoverPreview={cards[0]?.imageUrl}
                    onPickCover={() => setIsCoverPickerOpen(true)}
                    onClearCover={() => setEditCover(null)}
                    sentenceMode={sentenceMode}
                    onToggleSentenceMode={toggleSentenceMode}
                />
            )}

            {!isLocked && !isEditing && (isStarterBoard || !isOwner) && (
                <div
                    data-testid="clone-board-banner"
                    className="max-w-7xl mx-auto mb-4 px-3.5 py-3 sm:px-5 sm:py-3.5 rounded-2xl bg-gradient-to-r from-violet-50 via-purple-50 to-amber-50/70 dark:from-violet-950/50 dark:via-slate-900 dark:to-amber-950/30 border border-violet-200/80 dark:border-violet-800/50 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                >
                    <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-0">
                            <Sparkles className="w-4 h-4" />
                        </span>
                        <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 leading-snug">
                            <strong className="font-extrabold text-slate-900 dark:text-white">
                                {isStarterBoard ? 'Like this starter board?' : 'Want to use this board?'}
                            </strong>{' '}
                            Make your own free copy to add your photos, record your voice, or remove cards.
                        </p>
                    </div>

                    {isSignedIn ? (
                        <button
                            type="button"
                            data-testid="clone-board-cta"
                            onClick={handleCloneCurrentBoard}
                            disabled={isCloningBoard}
                            className="w-full sm:w-auto flex-shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-violet-600/20 disabled:opacity-60 transition-all cursor-pointer touch-manipulation"
                        >
                            {isCloningBoard ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <Sparkles className="w-4 h-4" />
                            )}
                            <span>{isCloningBoard ? 'Copying...' : 'Copy & Customize Board'}</span>
                        </button>
                    ) : (
                        <SignInButton mode="modal" forceRedirectUrl="/my-boards" signUpForceRedirectUrl="/my-boards">
                            <button
                                type="button"
                                data-testid="clone-board-cta"
                                onClick={handleRememberCloneBeforeSignIn}
                                className="w-full sm:w-auto flex-shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-violet-600/20 transition-all cursor-pointer touch-manipulation"
                            >
                                <Sparkles className="w-4 h-4" />
                                <span>Copy &amp; Customize Free</span>
                            </button>
                        </SignInButton>
                    )}
                </div>
            )}

            <BoardFilter
                cards={cards}
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                categoryFilter={categoryFilter}
                setCategoryFilter={setCategoryFilter}
                isEditing={isEditing}
            />

            <CardGrid
                cards={filteredCards}
                totalCardsCount={cards.length}
                isEditing={isEditing}
                cardSize={cardSize}
                onDragEnd={handleDragEnd}
                onDelete={handleDeleteCard}
                onEdit={handleEditCard}
                onMoveCopy={handleMoveCopyCard}
                searchTerm={searchTerm}
                onAddCard={() => setIsModalOpen(true)}
                onStartEditing={!isEditing && canEditBoard && cards.length === 0
                    ? () => router.push(`/board/${boardId}?edit=true`)
                    : undefined
                }
                onActivate={sentenceActive ? handleCardActivate : undefined}
                suppressSwipeSpeak={sentenceActive}
            />

            {sentenceActive && (
                <SentenceStrip
                    items={sentenceBuilder.items}
                    isPlaying={sentenceBuilder.playback.isPlaying}
                    currentKey={sentenceBuilder.playback.currentKey}
                    isFull={sentenceBuilder.isFull}
                    onPlay={() => sentenceBuilder.playback.play(sentenceBuilder.items)}
                    onStop={sentenceBuilder.playback.stop}
                    onRemoveItem={sentenceBuilder.removeItem}
                    onRemoveLast={sentenceBuilder.removeLast}
                    onClear={sentenceBuilder.clear}
                />
            )}

            {/* Like and Comments Section - Show for public boards, shared boards, and owners' boards (hidden while locked) */}
            {!isLocked && (board?.isPublic || initialIsShared || shareCount > 0 || (isOwner && !isStarterBoard)) && (
                <div className="mt-12 space-y-8 max-w-4xl mx-auto px-4">
                    {!isOwner && (board?.isPublic || initialIsShared) && (
                        <div className="flex flex-wrap items-center justify-center gap-4">
                            <LikeButton boardId={boardId} size="lg" />
                            {!isStarterBoard && (
                                <button
                                    type="button"
                                    onClick={() => setIsReportModalOpen(true)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                                    aria-label="Report this board"
                                >
                                    <Flag className="w-3.5 h-3.5" />
                                    Report board
                                </button>
                            )}
                        </div>
                    )}
                    <CommentsSection boardId={boardId} />
                </div>
            )}

            {/* Floating Add Card Button - Only in Edit Mode */}
            {isEditing && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 sm:left-auto sm:right-6 sm:translate-x-0 sm:bottom-8 z-40">
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="flex items-center gap-2 px-6 py-4 sm:px-8 sm:py-5 bg-gradient-to-r from-primary via-primary to-accent text-white rounded-full shadow-2xl shadow-primary/30 hover:shadow-primary/50 transition-all transform hover:scale-105 active:scale-95 group touch-manipulation"
                        aria-label="Add New Card"
                    >
                        <Plus className="w-6 h-6 sm:w-7 sm:h-7 group-hover:rotate-90 transition-transform duration-300" />
                        <span className="font-bold text-base sm:text-lg">Add Card</span>
                    </button>
                </div>
            )}

            {/* Modals */}
            <ReportModal
                isOpen={isReportModalOpen}
                onClose={() => setIsReportModalOpen(false)}
                targetType="board"
                boardId={boardId}
            />
            <AddCardModal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                onCardAdded={handleCardAdded}
                onCardUpdated={(updated) => {
                    handleCardUpdated(updated);
                    setIsModalOpen(false);
                    setEditingCard(null);
                }}
                boardId={boardId}
                editCard={editingCard}
                batchMode={isBatchMode}
                existingCategories={existingCategories}
                existingCardLabels={cards.map(c => c.label)}
                onBrowseExistingCards={() => {
                    setIsModalOpen(false);
                    setIsMergeBoardModalOpen(true);
                }}
            />

            {moveCopyCard && (
                <MoveCopyCardModal
                    isOpen={isMoveCopyModalOpen}
                    onClose={() => {
                        setIsMoveCopyModalOpen(false);
                        setMoveCopyCard(null);
                    }}
                    onSuccess={onMoveCopySuccessWrapper}
                    card={moveCopyCard}
                    currentBoardId={boardId}
                />
            )}

            <MergeBoardModal
                isOpen={isMergeBoardModalOpen}
                onClose={() => setIsMergeBoardModalOpen(false)}
                onMergeComplete={onMergeCompleteWrapper}
                boardId={boardId}
                existingCards={cards}
            />

            <BoardCoverPicker
                isOpen={isCoverPickerOpen}
                onClose={() => setIsCoverPickerOpen(false)}
                onSelected={(url) => {
                    setEditCover(url);
                    setIsCoverPickerOpen(false);
                }}
                boardCards={cards}
            />

            {canManageSharing && (
                <ShareBoardModal
                    isOpen={isShareModalOpen}
                    onClose={() => setIsShareModalOpen(false)}
                    board={board}
                    isPublic={isPublic}
                    onTogglePublic={handleTogglePublicFromShareModal}
                    onCopyLink={handleShare}
                    isCopied={isCopied}
                    onShareCountChange={setShareCount}
                />
            )}

            <ConfirmDialog
                isOpen={isDeleteDialogOpen}
                onClose={() => setIsDeleteDialogOpen(false)}
                onConfirm={handleDeleteBoard}
                title="Delete Board?"
                message={`Are you sure you want to delete "${board?.name}"? This will permanently delete the board and all its cards. This action cannot be undone.`}
                confirmText="Delete"
                cancelText="Cancel"
                variant="danger"
            />
        </main>
    );
}
