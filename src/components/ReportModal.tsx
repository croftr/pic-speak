'use client';

import { useState } from 'react';
import { Flag, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const REPORT_REASONS = [
    { value: 'inappropriate', label: 'Inappropriate or offensive content' },
    { value: 'privacy', label: 'Privacy concern (e.g. unconsented photo)' },
    { value: 'harassment', label: 'Harassment or hate speech' },
    { value: 'spam', label: 'Spam or misleading content' },
    { value: 'copyright', label: 'Copyright infringement' },
    { value: 'other', label: 'Other' },
] as const;

interface ReportModalProps {
    isOpen: boolean;
    onClose: () => void;
    targetType: 'board' | 'comment';
    boardId: string;
    commentId?: string;
    commentExcerpt?: string;
}

export default function ReportModal({
    isOpen,
    onClose,
    targetType,
    boardId,
    commentId,
    commentExcerpt,
}: ReportModalProps) {
    const [reason, setReason] = useState<string>('inappropriate');
    const [details, setDetails] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const res = await fetch('/api/report', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    targetType,
                    boardId,
                    commentId,
                    commentExcerpt,
                    reason,
                    details: details.trim() || undefined,
                }),
            });

            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error || 'Failed to submit report');
            }

            toast.success('Report submitted. Thank you for helping keep My Voice Board safe.');
            setDetails('');
            setReason('inappropriate');
            onClose();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Failed to submit report');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-modal-title"
        >
            <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                        <Flag className="w-5 h-5 text-rose-500" />
                        <h2 id="report-modal-title" className="text-xl font-bold text-slate-900 dark:text-white">
                            Report {targetType === 'board' ? 'Public Board' : 'Comment'}
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSubmitting}
                        className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
                        aria-label="Close report dialog"
                    >
                        <X className="w-5 h-5 text-slate-500" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                            Why are you reporting this {targetType}?
                        </p>
                        <div className="space-y-1.5">
                            {REPORT_REASONS.map((item) => (
                                <label
                                    key={item.value}
                                    className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
                                >
                                    <input
                                        type="radio"
                                        name="report-reason"
                                        value={item.value}
                                        checked={reason === item.value}
                                        onChange={(e) => setReason(e.target.value)}
                                        className="accent-violet-600"
                                    />
                                    <span className="text-sm text-slate-800 dark:text-slate-200">
                                        {item.label}
                                    </span>
                                </label>
                            ))}
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                            Additional details (optional)
                        </label>
                        <textarea
                            value={details}
                            onChange={(e) => setDetails(e.target.value)}
                            maxLength={500}
                            rows={3}
                            placeholder="Share any context that helps us review this report..."
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none"
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSubmitting}
                            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-bold transition-colors"
                        >
                            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flag className="w-4 h-4" />}
                            {isSubmitting ? 'Submitting...' : 'Submit Report'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
