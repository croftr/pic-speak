import type { Metadata } from 'next';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { LEGAL } from '@/lib/legal';
import ContactForm from '@/components/ContactForm';

export const metadata: Metadata = {
    title: `Contact - ${LEGAL.appName}`,
    description: `Get in touch with ${LEGAL.publisherName}, the creator of ${LEGAL.appName}. Share feedback, ask a question, report a bug, or say hello.`,
    alternates: {
        canonical: '/contact',
    },
    openGraph: {
        title: `Contact ${LEGAL.appName}`,
        description: `Have feedback, an idea, or a question about ${LEGAL.appName}? Send Rob a message directly.`,
        url: '/contact',
    },
};

export default function ContactPage() {
    return (
        <main className="min-h-screen px-4 sm:px-6 pt-10 pb-20">
            <div className="max-w-3xl mx-auto">
                <div className="mb-8">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 font-semibold text-sm mb-4">
                        <MessageCircle size={16} />
                        <span>Say Hello</span>
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight mb-3">
                        Get in Touch
                    </h1>
                    <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                        {LEGAL.appName} is built and run by one dad (Rob). Whether you have a feature idea,
                        ran into a snag, or just want to share how your family or classroom uses it — I&apos;d
                        genuinely love to hear from you.
                    </p>
                </div>

                <ContactForm />

                <div className="mt-8 pt-6 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-400">
                    <span>
                        {LEGAL.appName} &middot; Built by {LEGAL.publisherName}
                    </span>
                    <div className="flex items-center gap-4">
                        <Link href="/about" className="hover:text-slate-800 dark:hover:text-slate-200">
                            About
                        </Link>
                        <Link href="/privacy" className="hover:text-slate-800 dark:hover:text-slate-200">
                            Privacy Policy
                        </Link>
                        <Link href="/terms" className="hover:text-slate-800 dark:hover:text-slate-200">
                            Terms
                        </Link>
                    </div>
                </div>
            </div>
        </main>
    );
}
