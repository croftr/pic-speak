'use client';

import { useState } from 'react';
import { useClerk, useUser, SignInButton } from '@clerk/nextjs';
import { Trash2, AlertTriangle, Loader2, LogIn } from 'lucide-react';
import { toast } from 'sonner';

export default function DeleteAccountSection() {
    const { isLoaded, isSignedIn, user } = useUser();
    const { signOut } = useClerk();
    const [showConfirm, setShowConfirm] = useState(false);
    const [confirmText, setConfirmText] = useState('');
    const [isDeleting, setIsDeleting] = useState(false);

    const handleDeleteAccount = async () => {
        if (confirmText.trim().toUpperCase() !== 'DELETE') {
            toast.error('Please type DELETE to confirm.');
            return;
        }

        setIsDeleting(true);
        try {
            const res = await fetch('/api/user', { method: 'DELETE' });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error || 'Failed to delete account');
            }

            toast.success('Your account and all data have been permanently deleted.');
            await signOut({ redirectUrl: '/' });
        } catch (error) {
            console.error('Account deletion failed:', error);
            toast.error(error instanceof Error ? error.message : 'Failed to delete account');
            setIsDeleting(false);
        }
    };

    if (!isLoaded) {
        return (
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 flex items-center gap-3 text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Checking sign-in status...</span>
            </div>
        );
    }

    if (!isSignedIn) {
        return (
            <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-4">
                <p>
                    Sign in to permanently delete your account and all associated data immediately.
                </p>
                <SignInButton mode="modal">
                    <button
                        type="button"
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-sm transition-colors"
                    >
                        <LogIn size={16} />
                        Sign In to Delete Account
                    </button>
                </SignInButton>
            </div>
        );
    }

    return (
        <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 rounded-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                    <p className="font-bold text-slate-900 dark:text-white">
                        Signed in as {user?.primaryEmailAddress?.emailAddress || user?.fullName || 'your account'}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                        This action is permanent and cannot be undone. All of your boards, cards, photos, recordings, comments, and likes will be deleted immediately.
                    </p>
                </div>
            </div>

            {!showConfirm ? (
                <button
                    type="button"
                    onClick={() => setShowConfirm(true)}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm transition-colors"
                >
                    <Trash2 size={16} />
                    Delete My Account
                </button>
            ) : (
                <div className="space-y-3 pt-2 border-t border-rose-200 dark:border-rose-900/60">
                    <label className="block text-sm font-semibold text-slate-900 dark:text-white">
                        Type <span className="font-mono text-rose-600 dark:text-rose-400">DELETE</span> to confirm permanent account deletion:
                    </label>
                    <input
                        type="text"
                        value={confirmText}
                        onChange={(e) => setConfirmText(e.target.value)}
                        placeholder="DELETE"
                        disabled={isDeleting}
                        className="w-full max-w-xs px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                    <div className="flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={handleDeleteAccount}
                            disabled={isDeleting || confirmText.trim().toUpperCase() !== 'DELETE'}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-sm transition-colors"
                        >
                            {isDeleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                            {isDeleting ? 'Deleting Account...' : 'Permanently Delete Account'}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setShowConfirm(false);
                                setConfirmText('');
                            }}
                            disabled={isDeleting}
                            className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
