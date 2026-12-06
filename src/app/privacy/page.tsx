import type { Metadata } from 'next';
import Link from 'next/link';
import { Shield, Mail, Trash2 } from 'lucide-react';
import { LEGAL } from '@/lib/legal';
import CopyEmailButton from '@/components/CopyEmailButton';

export const metadata: Metadata = {
    title: `Privacy Policy - ${LEGAL.appName}`,
    description: `How ${LEGAL.appName} collects, uses, stores, and protects your data.`,
    alternates: {
        canonical: '/privacy',
    },
};

export default function PrivacyPolicyPage() {
    return (
        <main className="min-h-screen px-4 sm:px-6 pt-10 pb-20">
            <div className="max-w-3xl mx-auto">
                <div className="mb-8">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 font-semibold text-sm mb-4">
                        <Shield size={16} />
                        <span>Privacy Policy</span>
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight mb-2">
                        Privacy Policy
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                        Effective date: {LEGAL.effectiveDate} &middot; Published by {LEGAL.publisherName}
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl shadow-slate-900/5 border border-slate-100 dark:border-slate-800 p-6 sm:p-10 space-y-8 text-slate-600 dark:text-slate-300 leading-relaxed">
                    <section className="bg-violet-50 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/50 rounded-2xl p-5">
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
                            The Short Version
                        </h2>
                        <p className="text-slate-700 dark:text-slate-200">
                            {LEGAL.appName} is built to help people communicate — not to harvest data. We do not sell your personal information, we do not show advertisements, and we only collect what is necessary to save and sync your communication boards.
                        </p>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            1. Who We Are
                        </h2>
                        <p>
                            {LEGAL.appName} ({LEGAL.siteUrl}) is operated by {LEGAL.publisherName}. If you have any questions about this policy or your data, email{' '}
                            <a
                                href={`mailto:${LEGAL.supportEmail}`}
                                className="text-violet-600 dark:text-violet-400 font-semibold hover:underline"
                            >
                                {LEGAL.supportEmail}
                            </a>
                            .
                        </p>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            2. Information We Collect
                        </h2>
                        <ul className="list-disc pl-5 space-y-2">
                            <li>
                                <strong className="text-slate-900 dark:text-white">Account Information:</strong> When you create an account, our authentication provider (Clerk) collects your email address and optional profile details (such as your name or profile photo) so you can sign in and access your boards across devices.
                            </li>
                            <li>
                                <strong className="text-slate-900 dark:text-white">Boards, Cards &amp; Media:</strong> We store the communication boards, card labels, custom photos, and voice recordings you choose to create or upload.
                            </li>
                            <li>
                                <strong className="text-slate-900 dark:text-white">Community Activity:</strong> If you explicitly publish a board to the Public Boards library, or like/comment on a public board, that board or comment is visible to other users.
                            </li>
                            <li>
                                <strong className="text-slate-900 dark:text-white">Basic Technical &amp; Performance Data:</strong> We use Vercel Speed Insights to collect anonymous page performance metrics (such as load times) to keep the app fast and reliable. We do not use third-party advertising trackers.
                            </li>
                        </ul>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            3. Device Permissions
                        </h2>
                        <p>
                            {LEGAL.appName} only requests device permissions when you actively use a feature that needs them:
                        </p>
                        <ul className="list-disc pl-5 space-y-2">
                            <li>
                                <strong className="text-slate-900 dark:text-white">Microphone:</strong> Used only when you choose to record custom voice audio for a communication card.
                            </li>
                            <li>
                                <strong className="text-slate-900 dark:text-white">Photos / Camera:</strong> Used only when you choose to upload or take a photo for a communication card or board cover.
                            </li>
                        </ul>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            4. How We Use Your Data &amp; Service Providers
                        </h2>
                        <p>
                            We use your data strictly to provide and maintain {LEGAL.appName}. We rely on the following trusted infrastructure providers to run the app:
                        </p>
                        <ul className="list-disc pl-5 space-y-2">
                            <li>
                                <strong className="text-slate-900 dark:text-white">Clerk:</strong> Account authentication and session management.
                            </li>
                            <li>
                                <strong className="text-slate-900 dark:text-white">Vercel (Postgres, Blob Storage &amp; Hosting):</strong> Securely hosts the app, database, and uploaded images and audio files.
                            </li>
                            <li>
                                <strong className="text-slate-900 dark:text-white">Google Cloud Text-to-Speech &amp; Google Gemini AI:</strong> Used only when you explicitly request AI-generated card images or synthesized speech audio for a card label. Only the text prompt or card label you enter is sent to generate the asset.
                            </li>
                            <li>
                                <strong className="text-slate-900 dark:text-white">Resend:</strong> Used to deliver transactional and moderation emails.
                            </li>
                        </ul>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            5. Offline Storage on Your Device
                        </h2>
                        <p>
                            To let communication boards work without an internet connection, the app caches boards, card images, and audio locally in your browser or device storage. You can clear this data at any time by clearing the app or browser storage on your device.
                        </p>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            6. Children&apos;s Privacy
                        </h2>
                        <p>
                            {LEGAL.appName} is designed for parents, caregivers, teachers, speech-language therapists, and adult users to create and manage communication boards. Accounts should only be created and managed by adults (18+ or the age of majority in your jurisdiction). We do not knowingly collect personal information directly from children without parental or caregiver involvement. If you believe a child has created an account without consent, please contact{' '}
                            <a
                                href={`mailto:${LEGAL.supportEmail}`}
                                className="text-violet-600 dark:text-violet-400 font-semibold hover:underline"
                            >
                                {LEGAL.supportEmail}
                            </a>{' '}
                            and we will promptly delete the account and associated data.
                        </p>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            7. Data Retention &amp; Account Deletion
                        </h2>
                        <p>
                            We retain your account and board data for as long as your account remains active. You can delete individual boards or cards at any time inside the app, or request full deletion of your account and all associated data (boards, cards, uploaded photos and audio, likes, and comments).
                        </p>
                        <div className="pt-1">
                            <Link
                                href="/delete-account"
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-semibold text-sm transition-colors"
                            >
                                <Trash2 size={16} />
                                Account &amp; Data Deletion Instructions
                            </Link>
                        </div>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            8. Changes to This Policy
                        </h2>
                        <p>
                            We may update this Privacy Policy from time to time as the app evolves. When we do, we will update the effective date at the top of this page.
                        </p>
                    </section>

                    <section className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-sm">
                        <div className="inline-flex items-center gap-2">
                            <a
                                href={`mailto:${LEGAL.supportEmail}`}
                                className="inline-flex items-center gap-2 text-violet-600 dark:text-violet-400 font-semibold hover:underline"
                            >
                                <Mail size={16} />
                                {LEGAL.supportEmail}
                            </a>
                            <CopyEmailButton email={LEGAL.supportEmail} iconSize={14} />
                        </div>
                        <div className="flex items-center gap-4">
                            <Link href="/terms" className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
                                Terms of Service
                            </Link>
                            <Link href="/delete-account" className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
                                Delete Account
                            </Link>
                        </div>
                    </section>
                </div>
            </div>
        </main>
    );
}
