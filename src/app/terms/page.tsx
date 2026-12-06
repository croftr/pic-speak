import type { Metadata } from 'next';
import Link from 'next/link';
import { FileText, Mail } from 'lucide-react';
import { LEGAL } from '@/lib/legal';
import CopyEmailButton from '@/components/CopyEmailButton';

export const metadata: Metadata = {
    title: `Terms of Service - ${LEGAL.appName}`,
    description: `Terms of Service for using ${LEGAL.appName}.`,
    alternates: {
        canonical: '/terms',
    },
};

export default function TermsOfServicePage() {
    return (
        <main className="min-h-screen px-4 sm:px-6 pt-10 pb-20">
            <div className="max-w-3xl mx-auto">
                <div className="mb-8">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 font-semibold text-sm mb-4">
                        <FileText size={16} />
                        <span>Terms of Service</span>
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight mb-2">
                        Terms of Service
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                        Effective date: {LEGAL.effectiveDate} &middot; Published by {LEGAL.publisherName}
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl shadow-slate-900/5 border border-slate-100 dark:border-slate-800 p-6 sm:p-10 space-y-8 text-slate-600 dark:text-slate-300 leading-relaxed">
                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            1. Acceptance of Terms
                        </h2>
                        <p>
                            By accessing or using {LEGAL.appName} ({LEGAL.siteUrl} or our mobile app), you agree to these Terms of Service and our{' '}
                            <Link href="/privacy" className="text-violet-600 dark:text-violet-400 font-semibold hover:underline">
                                Privacy Policy
                            </Link>
                            .
                        </p>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            2. Accounts &amp; Eligibility
                        </h2>
                        <p>
                            Accounts are intended for parents, caregivers, educators, therapists, and adult users. You are responsible for maintaining the security of your account and for all content created or uploaded under it.
                        </p>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            3. Your Content &amp; Public Boards
                        </h2>
                        <p>
                            You retain ownership of the photos, audio recordings, and boards you create. By uploading content, you grant {LEGAL.appName} a limited license to host, store, and display that content solely to operate the service (including showing it to others if you explicitly mark a board as public).
                        </p>
                        <p>
                            When publishing a public board or posting a comment, you agree <strong className="text-slate-900 dark:text-white">not</strong> to upload or share content that:
                        </p>
                        <ul className="list-disc pl-5 space-y-2">
                            <li>Is unlawful, harassing, hateful, violent, sexually explicit, or abusive.</li>
                            <li>Infringes someone else&apos;s copyright, privacy, or other legal rights (for example, sharing identifiable photos of children publicly without appropriate permission).</li>
                            <li>Contains spam, malware, or attempts to disrupt the service.</li>
                        </ul>
                        <p>
                            We reserve the right to remove any public board or comment, or suspend accounts that violate these rules. To report inappropriate content, email{' '}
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
                            4. Not a Medical Device
                        </h2>
                        <p>
                            {LEGAL.appName} is a general communication aid and educational tool. It is not a certified medical device and does not replace professional medical advice, diagnosis, or speech-language therapy.
                        </p>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            5. Service Availability &amp; Disclaimer
                        </h2>
                        <p>
                            {LEGAL.appName} is provided free of charge on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis without warranties of any kind. While we work hard to keep the service reliable and your boards safe, we cannot guarantee uninterrupted availability and recommend keeping copies of any irreplaceable personal photos or recordings.
                        </p>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                            6. Account Deletion &amp; Termination
                        </h2>
                        <p>
                            You may stop using {LEGAL.appName} and delete your account at any time. See our{' '}
                            <Link href="/delete-account" className="text-violet-600 dark:text-violet-400 font-semibold hover:underline">
                                Account Deletion page
                            </Link>{' '}
                            for details.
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
                            <Link href="/privacy" className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
                                Privacy Policy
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
