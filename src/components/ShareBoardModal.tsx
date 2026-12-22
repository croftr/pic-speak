'use client';

import { useEffect, useState } from 'react';
import {
    X,
    UserPlus,
    Users,
    Globe,
    Lock,
    Trash2,
    Loader2,
    Check,
    Copy,
    Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { Board, BoardShare, BoardShareRole } from '@/types';

interface ShareBoardModalProps {
    isOpen: boolean;
    onClose: () => void;
    board: Board;
    isPublic: boolean;
    onTogglePublic: (nextPublic: boolean) => Promise<void>;
    onCopyLink: () => void;
    isCopied: boolean;
    onShareCountChange?: (count: number) => void;
}

export default function ShareBoardModal({
    isOpen,
    onClose,
    board,
    isPublic,
    onTogglePublic,
    onCopyLink,
    isCopied,
    onShareCountChange,
}: ShareBoardModalProps) {
    const [shares, setShares] = useState<BoardShare[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [email, setEmail] = useState('');
    const [role, setRole] = useState<BoardShareRole>('viewer');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [updatingShareId, setUpdatingShareId] = useState<string | null>(null);
    const [removingShareId, setRemovingShareId] = useState<string | null>(null);
    const [isTogglingPublic, setIsTogglingPublic] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        let cancelled = false;

        async function loadShares() {
            setIsLoading(true);
            try {
                const res = await fetch(`/api/boards/${board.id}/shares`);
                if (res.ok && !cancelled) {
                    const data: BoardShare[] = await res.json();
                    setShares(data);
                    onShareCountChange?.(data.length);
                }
            } catch (error) {
                console.error('Failed to load board shares:', error);
            } finally {
                if (!cancelled) setIsLoading(false);
            }
        }

        loadShares();
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, board.id]);

    if (!isOpen) return null;

    const handleInvite = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedEmail = email.trim().toLowerCase();
        if (!trimmedEmail) return;

        setIsSubmitting(true);
        try {
            const res = await fetch(`/api/boards/${board.id}/shares`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: trimmedEmail, role }),
            });

            const data = await res.json().catch(() => null);
            if (!res.ok) {
                toast.error(data?.error || 'Failed to share board');
                return;
            }

            const newShare: BoardShare = data.share;
            setShares(prev => {
                const exists = prev.some(s => s.id === newShare.id);
                const next = exists
                    ? prev.map(s => (s.id === newShare.id ? newShare : s))
                    : [newShare, ...prev];
                onShareCountChange?.(next.length);
                return next;
            });

            setEmail('');
            setRole('viewer');

            if (data.created) {
                toast.success(
                    data.emailSent
                        ? `Shared with ${trimmedEmail} — invite email sent!`
                        : `Shared with ${trimmedEmail}!`
                );
            } else {
                toast.success(`Updated permissions for ${trimmedEmail}`);
            }
        } catch (error) {
            console.error('Error sharing board:', error);
            toast.error('Failed to share board');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleRoleChange = async (shareId: string, nextRole: BoardShareRole) => {
        setUpdatingShareId(shareId);
        try {
            const res = await fetch(`/api/boards/${board.id}/shares/${shareId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ role: nextRole }),
            });

            if (!res.ok) {
                const data = await res.json().catch(() => null);
                toast.error(data?.error || 'Failed to update permission');
                return;
            }

            const updated: BoardShare = await res.json();
            setShares(prev => prev.map(s => (s.id === shareId ? updated : s)));
            toast.success(
                nextRole === 'editor'
                    ? 'Updated to full edit access'
                    : 'Updated to read-only access'
            );
        } catch (error) {
            console.error('Error updating share role:', error);
            toast.error('Failed to update permission');
        } finally {
            setUpdatingShareId(null);
        }
    };

    const handleRemoveShare = async (share: BoardShare) => {
        setRemovingShareId(share.id);
        try {
            const res = await fetch(`/api/boards/${board.id}/shares/${share.id}`, {
                method: 'DELETE',
            });

            if (!res.ok) {
                toast.error('Failed to remove access');
                return;
            }

            setShares(prev => {
                const next = prev.filter(s => s.id !== share.id);
                onShareCountChange?.(next.length);
                return next;
            });
            toast.success(`Removed access for ${share.sharedWithEmail}`);
        } catch (error) {
            console.error('Error removing share:', error);
            toast.error('Failed to remove access');
        } finally {
            setRemovingShareId(null);
        }
    };

    const handlePublicSwitch = async (nextPublic: boolean) => {
        setIsTogglingPublic(true);
        try {
            await onTogglePublic(nextPublic);
        } finally {
            setIsTogglingPublic(false);
        }
    };

    return (
        <div
            className="fixed inset-0 bg-black/50 z-[70] flex items-end sm:items-center justify-center sm:p-4 backdrop-blur-sm"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-board-title"
        >
            <div
                className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl border border-gray-100 dark:border-gray-800 max-h-[90vh] overflow-y-auto animate-in fade-in slide-in-from-bottom-8 sm:zoom-in-95 sm:slide-in-from-bottom-0"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 mb-5">
                    <div className="min-w-0">
                        <h2
                            id="share-board-title"
                            className="text-xl font-display font-extrabold text-gray-900 dark:text-white flex items-center gap-2"
                        >
                            <Users className="w-5 h-5 text-primary flex-shrink-0" />
                            <span className="truncate">Share &ldquo;{board.name}&rdquo;</span>
                        </h2>
                        <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                            Invite specific people by email, or make this board public.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-full text-gray-500 transition-colors touch-manipulation"
                        aria-label="Close share dialog"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Invite Form */}
                <form onSubmit={handleInvite} className="space-y-3 mb-6">
                    <label
                        htmlFor="share-email-input"
                        className="block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400"
                    >
                        Share with a person
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                        <input
                            id="share-email-input"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="name@example.com"
                            className="flex-1 px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-slate-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                        />
                        <select
                            aria-label="Permission level"
                            value={role}
                            onChange={(e) => setRole(e.target.value as BoardShareRole)}
                            className="px-3 py-2.5 text-sm font-medium rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-slate-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                        >
                            <option value="viewer">Read-only</option>
                            <option value="editor">Full edit</option>
                        </select>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                            {role === 'editor'
                                ? 'Can view, use, copy, comment, and add/edit/reorder cards.'
                                : 'Can view, use, print, copy, like, and comment.'}
                        </p>
                        <button
                            type="submit"
                            disabled={isSubmitting || !email.trim()}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-50 transition-all shadow-sm flex-shrink-0 touch-manipulation"
                        >
                            {isSubmitting ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <UserPlus className="w-4 h-4" />
                            )}
                            <span>Share</span>
                        </button>
                    </div>
                </form>

                {/* People With Access */}
                <div className="mb-6">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-2.5">
                        People with access ({shares.length})
                    </h3>

                    {isLoading ? (
                        <div className="flex items-center justify-center py-6 text-gray-400">
                            <Loader2 className="w-5 h-5 animate-spin" />
                        </div>
                    ) : shares.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-gray-200 dark:border-gray-700 p-4 text-center text-xs sm:text-sm text-gray-500 dark:text-gray-400">
                            Not shared with any individuals yet.
                        </div>
                    ) : (
                        <ul className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                            {shares.map((share) => (
                                <li
                                    key={share.id}
                                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800/80 border border-gray-200/80 dark:border-gray-700/80"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                                            {share.sharedWithEmail}
                                        </p>
                                        {!share.sharedWithUserId && (
                                            <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                                                <Clock className="w-3 h-3" />
                                                Pending sign-up
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-1.5 flex-shrink-0">
                                        <select
                                            aria-label={`Permission for ${share.sharedWithEmail}`}
                                            value={share.role}
                                            disabled={updatingShareId === share.id}
                                            onChange={(e) =>
                                                handleRoleChange(share.id, e.target.value as BoardShareRole)
                                            }
                                            className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-slate-900 text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
                                        >
                                            <option value="viewer">Read-only</option>
                                            <option value="editor">Full edit</option>
                                        </select>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveShare(share)}
                                            disabled={removingShareId === share.id}
                                            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors disabled:opacity-50"
                                            title="Remove access"
                                            aria-label={`Remove ${share.sharedWithEmail}`}
                                        >
                                            {removingShareId === share.id ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : (
                                                <Trash2 className="w-4 h-4" />
                                            )}
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {/* General Visibility (Public vs Private) */}
                <div className="pt-4 border-t border-gray-200 dark:border-gray-800 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span
                                className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                                    isPublic
                                        ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400'
                                        : 'bg-gray-100 text-gray-500 dark:bg-slate-800 dark:text-gray-400'
                                }`}
                            >
                                {isPublic ? <Globe className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                            </span>
                            <div className="min-w-0">
                                <p className="text-sm font-bold text-gray-900 dark:text-white">
                                    {isPublic ? 'Public board' : 'Private board'}
                                </p>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    {isPublic
                                        ? 'Anyone with the link can view and copy'
                                        : 'Only you and people invited above can access'}
                                </p>
                            </div>
                        </div>

                        <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={isPublic}
                                disabled={isTogglingPublic}
                                onChange={(e) => handlePublicSwitch(e.target.checked)}
                                className="sr-only peer"
                                aria-label="Toggle public board"
                            />
                            <div className="w-11 h-6 bg-gray-200 dark:bg-slate-700 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary/40 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary" />
                        </label>
                    </div>

                    {(isPublic || shares.length > 0) && (
                        <button
                            type="button"
                            onClick={onCopyLink}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-sm font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors touch-manipulation"
                        >
                            {isCopied ? (
                                <>
                                    <Check className="w-4 h-4 text-green-500" />
                                    <span>Link copied!</span>
                                </>
                            ) : (
                                <>
                                    <Copy className="w-4 h-4" />
                                    <span>Copy board link</span>
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
