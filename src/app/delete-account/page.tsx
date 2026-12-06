import type { Metadata } from 'next';
import Link from 'next/link';
import { Trash2, Mail, ShieldCheck } from 'lucide-react';
import { LEGAL } from '@/lib/legal';
import DeleteAccountSection from '@/components/DeleteAccountSection';
import CopyEmailButton from '@/components/CopyEmailButton';

export const metadata: Metadata = {
    title: `Delete Account & Data - ${LEGAL.appName}`,
    description: `How to delete your ${LEGAL.appName} account and all associated boards, images, and audio recordings.`,
    alternates: {
        canonical: '/delete-account',
    },
};

export default function DeleteAccountPage() {
    const mailtoHref = `mailto:${LEGAL.supportEmail}?subject=${encodeURIComponent(
        `${LEGAL.appName} - Account Deletion Request`
    )}&body=${encodeURIComponent(
        'Please delete my My Voice Board account and all associated boards, cards, images, and audio recordings.\n\nAccount email address: '
    )}`;

    return (
        <main className="min-h-screen px-4 sm:px-6 pt-10 pb-20">
            <div className="max-w-3xl mx-auto">
                <div className="mb-8">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 font-semibold text-sm mb-4">
                        <Trash2 size={16} />
                        <span>Account &amp; Data Deletion</span>
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight mb-2">
                        Delete Your Account &amp; Data
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                        {LEGAL.appName} &middot; Published by {LEGAL.publisherName}
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl shadow-slate-900/5 border border-slate-100 dark:border-slate-800 p-6 sm:p-10 space-y-8 text-slate-600 dark:text-slate-300 leading-relaxed">
                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            What Gets Deleted
                        </h2>
                        <p>
                            When your {LEGAL.appName} account is deleted, we permanently remove:
                        </p>
                        <ul className="list-disc pl-5 space-y-2">
                            <li>Your authentication profile and login credentials (Clerk account).</li>
                            <li>All communication boards and cards you created (both private and public).</li>
                            <li>All custom photos and voice recordings you uploaded to our storage.</li>
                            <li>All comments and likes you posted on public boards.</li>
                        </ul>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            No personal data is retained after deletion, aside from standard short-lived infrastructure logs maintained by our hosting provider for security and reliability.
                        </p>
                    </section>

                    <section className="space-y-4">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            Delete Your Account Immediately
                        </h2>
                        <DeleteAccountSection />
                    </section>

                    <section className="space-y-4">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            Can&apos;t Sign In? Request Deletion by Email
                        </h2>
                        <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-4">
                            <p>
                                If you no longer have access to your account or have uninstalled the app, email us from the email address linked to your account. We process deletion requests within 7 days and send confirmation once complete.
                            </p>
                            <a
                                href={mailtoHref}
                                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white font-bold text-sm transition-colors"
                            >
                                <Mail size={16} />
                                Email {LEGAL.supportEmail}
                            </a>
                        </div>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            Delete Individual Boards or Cards Only
                        </h2>
                        <p>
                            If you want to keep your account and only remove specific data, you can delete any board or card directly from{' '}
                            <Link href="/my-boards" className="text-violet-600 dark:text-violet-400 font-semibold hover:underline">
                                My Boards
                            </Link>
                            .
                        </p>
                    </section>

                    <section className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-sm">
                        <div className="inline-flex items-center gap-2 text-slate-500 dark:text-slate-400">
                            <ShieldCheck size={16} className="text-green-500" />
                            <span>Questions? Contact {LEGAL.supportEmail}</span>
                            <CopyEmailButton email={LEGAL.supportEmail} iconSize={14} />
                        </div>
                        <div className="flex items-center gap-4">
                            <Link href="/privacy" className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
                                Privacy Policy
                            </Link>
                            <Link href="/terms" className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
                                Terms of Service
                            </Link>
                        </div>
                    </section>
                </div>
            </div>
        </main>
    );
}
