'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Board } from '@/types';
import { useSettings } from '@/contexts/SettingsContext';
import {
    Upload, ArrowLeft, Loader2, Trash2,
    Share2, Check, Pencil, Users,
    Grid3X3, Grid2X2, LayoutGrid, Layers, ChevronDown, ChevronUp, Settings, LockOpen,
    Image as ImageIcon, Printer, Download, MessageSquarePlus
} from 'lucide-react';

interface BoardToolbarProps {
    board: Board;
    isEditing: boolean;
    canManageSharing: boolean;
    canEditBoard: boolean;
    canDeleteBoard: boolean;
    shareCount?: number;
    editName: string;
    setEditName: (name: string) => void;
    editDesc: string;
    setEditDesc: (desc: string) => void;
    isPublic: boolean;
    setIsPublic: (isPublic: boolean) => void;
    isSaving: boolean;
    onSave: () => void;
    onDelete: () => void;
    onShare: () => void;
    onOpenShareModal?: () => void;
    isCopied: boolean;
    onBatchUpload: () => void;
    onMergeBoard: () => void;
    onExport: () => void;
    isExporting: boolean;
    onLock: () => void;
    coverImageUrl: string | null;
    fallbackCoverPreview?: string;
    onPickCover: () => void;
    onClearCover: () => void;
    sentenceMode: boolean;
    onToggleSentenceMode: () => void;
}

export default function BoardToolbar({
    board,
    isEditing,
    canManageSharing,
    canEditBoard,
    canDeleteBoard,
    shareCount = 0,
    editName,
    setEditName,
    editDesc,
    setEditDesc,
    isPublic,
    setIsPublic,
    isSaving,
    onSave,
    onDelete,
    onShare,
    onOpenShareModal,
    isCopied,
    onBatchUpload,
    onMergeBoard,
    onExport,
    isExporting,
    onLock,
    coverImageUrl,
    fallbackCoverPreview,
    onPickCover,
    onClearCover,
    sentenceMode,
    onToggleSentenceMode
}: BoardToolbarProps) {
    const { cardSize: userCardSize, setCardSize } = useSettings();
    const [isSettingsExpanded, setIsSettingsExpanded] = useState(false);
    const [isHeaderVisible, setIsHeaderVisible] = useState(true);
    const [lastScrollY, setLastScrollY] = useState(0);

    // Header scroll visibility
    useEffect(() => {
        const handleScroll = () => {
            const currentScrollY = window.scrollY;

            // Show header when scrolling up, hide when scrolling down
            if (currentScrollY < lastScrollY || currentScrollY < 10) {
                setIsHeaderVisible(true);
            } else if (currentScrollY > lastScrollY && currentScrollY > 80) {
                setIsHeaderVisible(false);
            }

            setLastScrollY(currentScrollY);
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, [lastScrollY]);

    return (
        <>
            <header className={`max-w-7xl mx-auto mb-4 md:mb-6 sticky top-16 sm:top-[4.5rem] z-40 transition-transform duration-300 ${isHeaderVisible ? 'translate-y-0' : '-translate-y-[150%]'
                }`}>
                {isEditing ? (
                    // EDIT MODE
                    <div className="rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-md border border-gray-100 dark:border-gray-800">
                        {/* Top bar: back, name, save */}
                        <div className="flex items-center justify-between gap-2 p-2 sm:p-3">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                                <Link
                                    href={`/board/${board?.id}`}
                                    className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors flex items-center justify-center text-gray-600 dark:text-gray-300 flex-shrink-0 touch-manipulation"
                                    title="Done Editing"
                                >
                                    <ArrowLeft className="w-5 h-5" />
                                </Link>
                                <span data-testid="board-toolbar-name" className="font-semibold text-sm sm:text-base text-gray-900 dark:text-white truncate">
                                    {editName || 'Untitled Board'}
                                </span>
                            </div>

                            <div className="flex items-center gap-1.5 flex-shrink-0">
                                <button
                                    onClick={onSave}
                                    disabled={isSaving}
                                    className="bg-primary text-white px-3 py-2 rounded-lg font-semibold shadow-md hover:shadow-lg hover:bg-primary/90 transition-all flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed text-sm touch-manipulation"
                                >
                                    {isSaving ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <Check className="w-4 h-4" />
                                    )}
                                    <span className="hidden sm:inline">Save</span>
                                </button>
                            </div>
                        </div>

                        {/* Action buttons row - always visible */}
                        <div className="flex items-center gap-1.5 px-2 sm:px-3 pb-2 sm:pb-3 flex-wrap">
                            <button
                                onClick={() => setIsSettingsExpanded(!isSettingsExpanded)}
                                className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors touch-manipulation ${
                                    isSettingsExpanded
                                        ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary'
                                        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800'
                                }`}
                            >
                                <Settings className="w-4 h-4" />
                                <span className="hidden xs:inline">Board Settings</span>
                                <span className="xs:hidden">Settings</span>
                                {isSettingsExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                )}
                            </button>
                            <button
                                onClick={onBatchUpload}
                                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-purple-50 dark:hover:bg-purple-900/20 hover:text-purple-600 dark:hover:text-purple-400 rounded-lg transition-colors touch-manipulation"
                            >
                                <Upload className="w-4 h-4" />
                                <span className="hidden sm:inline">Add Many Photos</span>
                                <span className="sm:hidden">Upload</span>
                            </button>
                            <button
                                onClick={onMergeBoard}
                                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-blue-900/20 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg transition-colors touch-manipulation"
                            >
                                <Layers className="w-4 h-4" />
                                <span className="hidden sm:inline">Copy cards from another board</span>
                                <span className="sm:hidden">Copy</span>
                            </button>
                            <button
                                onClick={onExport}
                                disabled={isExporting}
                                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 hover:text-emerald-600 dark:hover:text-emerald-400 rounded-lg transition-colors touch-manipulation disabled:opacity-50"
                            >
                                {isExporting ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Download className="w-4 h-4" />
                                )}
                                <span className="hidden sm:inline">Export backup</span>
                                <span className="sm:hidden">Export</span>
                            </button>
                            {canManageSharing && onOpenShareModal && (
                                <button
                                    onClick={onOpenShareModal}
                                    className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg transition-colors touch-manipulation"
                                >
                                    <Users className="w-4 h-4" />
                                    <span className="hidden sm:inline">
                                        Share{shareCount > 0 ? ` (${shareCount})` : ''}
                                    </span>
                                    <span className="sm:hidden">Share</span>
                                </button>
                            )}
                            {canDeleteBoard && (
                                <button
                                    onClick={onDelete}
                                    className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors touch-manipulation ml-auto"
                                >
                                    <Trash2 className="w-4 h-4" />
                                    <span className="hidden sm:inline">Delete Board</span>
                                    <span className="sm:hidden">Delete</span>
                                </button>
                            )}
                        </div>
                    </div>
                ) : (
                    // VIEW MODE - Ultra clean for focus on cards
                    <div className="flex items-center justify-between gap-2 px-1.5 py-1.5 rounded-2xl bg-white/85 dark:bg-slate-900/85 backdrop-blur-md shadow-sm border border-gray-100/80 dark:border-gray-800/80">
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            <Link
                                href="/my-boards"
                                className="p-1.5 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors flex-shrink-0 touch-manipulation"
                                title="Back"
                            >
                                <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                            </Link>
                            <h1 className="text-sm sm:text-base font-display font-bold text-gray-900 dark:text-white truncate">
                                {board?.name || 'Loading...'}
                            </h1>
                        </div>
                        <div className="flex items-center gap-1">
                            {/* Edit button for owners, admins, and shared editors */}
                            {canEditBoard && (
                                <Link
                                    href={`/board/${board?.id}?edit=true`}
                                    className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors touch-manipulation"
                                    aria-label="Edit board"
                                    title="Edit board"
                                >
                                    <Pencil className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                                </Link>
                            )}
                            {/* Share button - opens Share modal for owners/admins, copies link for public viewers */}
                            {canManageSharing && onOpenShareModal ? (
                                <button
                                    onClick={onOpenShareModal}
                                    className="relative p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors touch-manipulation"
                                    aria-label="Share board"
                                    title="Share board"
                                >
                                    <Share2 className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                                    {shareCount > 0 && (
                                        <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center">
                                            {shareCount}
                                        </span>
                                    )}
                                </button>
                            ) : board?.isPublic ? (
                                <button
                                    onClick={onShare}
                                    className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors touch-manipulation"
                                    title="Share board"
                                >
                                    {isCopied ? (
                                        <Check className="w-5 h-5 text-green-500" />
                                    ) : (
                                        <Share2 className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                                    )}
                                </button>
                            ) : null}
                            {/* Print the board as physical cards */}
                            <Link
                                href={`/board/${board?.id}/print`}
                                className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors touch-manipulation"
                                aria-label="Print board"
                                title="Print board"
                            >
                                <Printer className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                            </Link>
                            {/* Sentence builder mode toggle */}
                            <button
                                onClick={onToggleSentenceMode}
                                aria-pressed={sentenceMode}
                                className={`p-2 rounded-lg transition-colors touch-manipulation ${
                                    sentenceMode
                                        ? 'bg-primary/10 text-primary'
                                        : 'hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-500 dark:text-gray-400'
                                }`}
                                aria-label="Toggle sentence builder"
                                title="Build sentences from multiple cards"
                            >
                                <MessageSquarePlus className="w-5 h-5" />
                            </button>
                            {/* Card size toggle - cycles through sizes */}
                            <button
                                onClick={() => {
                                    const sizes: ('small' | 'medium' | 'large')[] = ['small', 'medium', 'large'];
                                    const currentIndex = sizes.indexOf(userCardSize);
                                    const nextIndex = (currentIndex + 1) % sizes.length;
                                    setCardSize(sizes[nextIndex]);
                                }}
                                className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors touch-manipulation"
                                title={`Card size: ${userCardSize}`}
                            >
                                {userCardSize === 'small' && <Grid3X3 className="w-5 h-5 text-gray-500 dark:text-gray-400" />}
                                {userCardSize === 'medium' && <Grid2X2 className="w-5 h-5 text-gray-500 dark:text-gray-400" />}
                                {userCardSize === 'large' && <LayoutGrid className="w-5 h-5 text-gray-500 dark:text-gray-400" />}
                            </button>
                            {/* Lock board for child/kiosk use */}
                            <button
                                onClick={() => {
                                    document.documentElement.requestFullscreen?.().catch(() => {});
                                    onLock();
                                }}
                                className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-lg transition-colors touch-manipulation"
                                aria-label="Lock board for child use"
                                title="Lock board for child use"
                            >
                                <LockOpen className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                            </button>
                        </div>
                    </div>
                )}
            </header>

            {/* Board Settings Panel - Collapsible in Edit Mode */}
            {isEditing && isSettingsExpanded && (
                <div className="max-w-7xl mx-auto mb-4 px-1 animate-in slide-in-from-top-2 duration-200">
                    <div className="bg-white dark:bg-slate-900 rounded-xl p-3 sm:p-4 border border-gray-200 dark:border-gray-700 shadow-sm space-y-3">
                        {/* Board Name Input */}
                        <div>
                            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5 px-0.5">
                                Board Name
                            </label>
                            <input
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="w-full text-base font-semibold bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-gray-700 focus:border-primary focus:ring-1 focus:ring-primary/30 rounded-lg px-3 py-2.5 outline-none text-gray-900 dark:text-white placeholder-gray-400 transition-all"
                                placeholder="Enter board name..."
                            />
                        </div>

                        {/* Description Input */}
                        <div>
                            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5 px-0.5">
                                Description <span className="text-gray-400">(optional)</span>
                            </label>
                            <input
                                value={editDesc}
                                onChange={(e) => setEditDesc(e.target.value)}
                                className="w-full text-sm bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-gray-700 focus:border-primary focus:ring-1 focus:ring-primary/30 rounded-lg px-3 py-2.5 outline-none text-gray-700 dark:text-gray-300 placeholder-gray-400 transition-all"
                                placeholder="Add a description..."
                            />
                        </div>

                        {/* Public Toggle & Sharing - Owner/Admin only */}
                        {canManageSharing && (
                            <div className="space-y-2">
                                <label className="flex items-center gap-3 p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-gray-700 rounded-lg cursor-pointer hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors">
                                    <input
                                        type="checkbox"
                                        checked={isPublic}
                                        onChange={(e) => setIsPublic(e.target.checked)}
                                        className="w-4 h-4 rounded border-2 border-gray-300 dark:border-gray-600 text-primary focus:ring-primary focus:ring-2 cursor-pointer flex-shrink-0"
                                    />
                                    <div className="flex-1 min-w-0">
                                        <span className="block text-sm font-medium text-gray-900 dark:text-white">Public Board</span>
                                        <span className="block text-xs text-gray-500 dark:text-gray-400">Share with anyone via link</span>
                                    </div>
                                    {isPublic && (
                                        <button
                                            onClick={(e) => {
                                                e.preventDefault();
                                                onShare();
                                            }}
                                            className="p-1.5 text-primary hover:bg-primary/10 rounded-md transition-colors flex-shrink-0"
                                            title="Copy share link"
                                        >
                                            {isCopied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                                        </button>
                                    )}
                                </label>
                                {onOpenShareModal && (
                                    <button
                                        type="button"
                                        onClick={onOpenShareModal}
                                        className="w-full flex items-center justify-between gap-2 p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors text-left"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <Users className="w-4 h-4 text-primary flex-shrink-0" />
                                            <div className="min-w-0">
                                                <span className="block text-sm font-medium text-gray-900 dark:text-white">
                                                    Share with specific people
                                                </span>
                                                <span className="block text-xs text-gray-500 dark:text-gray-400">
                                                    {shareCount > 0
                                                        ? `Shared with ${shareCount} ${shareCount === 1 ? 'person' : 'people'}`
                                                        : 'Invite individuals by email (read-only or full edit)'}
                                                </span>
                                            </div>
                                        </div>
                                        <span className="text-xs font-semibold text-primary flex-shrink-0">Manage</span>
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Cover Image */}
                        <div>
                            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5 px-0.5">
                                Cover Image <span className="text-gray-400">(shown on board tiles)</span>
                            </label>
                            <div className="flex items-center gap-3 p-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-gray-700 rounded-lg">
                                <div className="relative w-20 aspect-[4/3] rounded-md overflow-hidden bg-gray-200 dark:bg-slate-700 flex-shrink-0">
                                    {(coverImageUrl || fallbackCoverPreview) ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={coverImageUrl || fallbackCoverPreview}
                                            alt="Board cover"
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center">
                                            <ImageIcon className="w-5 h-5 text-gray-400" />
                                        </div>
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <span className="block text-xs text-gray-500 dark:text-gray-400">
                                        {coverImageUrl
                                            ? 'Custom cover'
                                            : fallbackCoverPreview
                                                ? "Using first card's image"
                                                : 'No cover yet'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                    <button
                                        onClick={onPickCover}
                                        className="px-3 py-1.5 text-xs font-semibold rounded-md border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:border-primary hover:text-primary transition-colors touch-manipulation"
                                    >
                                        {coverImageUrl ? 'Change' : 'Choose'}
                                    </button>
                                    {coverImageUrl && (
                                        <button
                                            onClick={onClearCover}
                                            className="px-3 py-1.5 text-xs font-semibold rounded-md text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors touch-manipulation"
                                        >
                                            Remove
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
