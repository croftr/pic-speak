'use client';

import { useState } from 'react';
import { useUser } from '@clerk/nextjs';
import { Mail, Copy, Check, Send, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { LEGAL } from '@/lib/legal';

const TOPICS = [
    { id: 'feedback', label: 'Feedback or idea' },
    { id: 'question', label: 'Question or help' },
    { id: 'story', label: 'How we use it' },
    { id: 'bug', label: 'Something isn\u2019t working' },
    { id: 'other', label: 'Just saying hello' },
] as const;

type TopicId = (typeof TOPICS)[number]['id'];

export default function ContactForm() {
    const { user } = useUser();

    const defaultName = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();
    const defaultEmail = user?.primaryEmailAddress?.emailAddress || user?.emailAddresses[0]?.emailAddress || '';

    const [nameInput, setNameInput] = useState<string | null>(null);
    const [emailInput, setEmailInput] = useState<string | null>(null);
    const [topic, setTopic] = useState<TopicId>('feedback');
    const [message, setMessage] = useState('');
    const [website, setWebsite] = useState(''); // Honeypot

    const name = nameInput ?? defaultName;
    const email = emailInput ?? defaultEmail;

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sentToEmail, setSentToEmail] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const handleCopyEmail = async () => {
        try {
            await navigator.clipboard.writeText(LEGAL.supportEmail);
            setCopied(true);
            toast.success('Email address copied');
            setTimeout(() => setCopied(false), 2500);
        } catch {
            toast.error(`Couldn't copy automatically — email is ${LEGAL.supportEmail}`);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        const cleanEmail = email.trim();
        const cleanMessage = message.trim();

        if (!cleanEmail) {
            setError('Please enter your email address so I can reply.');
            return;
        }
        if (cleanMessage.length < 5) {
            setError('Please write a short message (at least 5 characters).');
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await fetch('/api/contact', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: name.trim(),
                    email: cleanEmail,
                    topic,
                    message: cleanMessage,
                    website,
                }),
            });

            const data = await res.json().catch(() => null);
            if (!res.ok) {
                setError(data?.error || `Couldn't send your message. Please email ${LEGAL.supportEmail} directly.`);
                return;
            }

            setSentToEmail(cleanEmail);
            setMessage('');
            toast.success('Message sent!');
        } catch {
            setError(`Couldn't reach the server — you can email ${LEGAL.supportEmail} directly instead.`);
        } finally {
            setIsSubmitting(false);
        }
    };

    const mailtoHref = `mailto:${LEGAL.supportEmail}?subject=${encodeURIComponent(`${LEGAL.appName} — Hello!`)}`;

    return (
        <div className="space-y-6">
            {/* Direct Email Card */}
            <div className="bg-violet-50 dark:bg-violet-950/30 rounded-3xl p-6 sm:p-8 border border-violet-100 dark:border-violet-900/50">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                        <div className="p-3 bg-violet-100 dark:bg-violet-900/50 text-violet-600 dark:text-violet-300 rounded-2xl shrink-0">
                            <Mail size={24} />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                                Email me directly
                            </h2>
                            <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                                Comes straight to my personal inbox — no bots, no ticket queues.
                            </p>
                            <a
                                href={mailtoHref}
                                className="inline-block mt-2 text-base font-bold text-violet-700 dark:text-violet-300 hover:underline break-all"
                            >
                                {LEGAL.supportEmail}
                            </a>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 sm:shrink-0">
                        <a
                            href={mailtoHref}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold text-sm shadow-sm transition-colors touch-manipulation"
                        >
                            <Mail size={16} />
                            Open Mail App
                        </a>
                        <button
                            type="button"
                            onClick={handleCopyEmail}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-semibold text-sm transition-colors cursor-pointer touch-manipulation"
                        >
                            {copied ? (
                                <>
                                    <Check size={16} className="text-emerald-600 dark:text-emerald-400" />
                                    <span>Copied</span>
                                </>
                            ) : (
                                <>
                                    <Copy size={16} />
                                    <span>Copy</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {/* In-App Message Form */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl shadow-slate-900/5 border border-slate-100 dark:border-slate-800 p-6 sm:p-10">
                {sentToEmail ? (
                    <div className="text-center py-6 space-y-4">
                        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                            <CheckCircle2 size={32} />
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                            Thanks for reaching out!
                        </h2>
                        <p className="text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
                            Your message is on its way to my inbox. I&apos;ll reply to{' '}
                            <strong className="text-slate-900 dark:text-white">{sentToEmail}</strong> as soon as I can.
                        </p>
                        <div className="pt-2">
                            <button
                                type="button"
                                onClick={() => setSentToEmail(null)}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-sm transition-colors cursor-pointer touch-manipulation"
                            >
                                Send another message
                            </button>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                                Or send a quick message here
                            </h2>
                            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                                Handy if you&apos;re on a tablet or device without a mail app set up.
                            </p>
                        </div>

                        {/* Honeypot field hidden from real users */}
                        <div className="sr-only" aria-hidden="true">
                            <label htmlFor="contact-website">Website</label>
                            <input
                                id="contact-website"
                                name="website"
                                type="text"
                                tabIndex={-1}
                                autoComplete="off"
                                value={website}
                                onChange={(e) => setWebsite(e.target.value)}
                            />
                        </div>

                        {/* Topic selector */}
                        <div>
                            <span className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-2">
                                What&apos;s this about?
                            </span>
                            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Message topic">
                                {TOPICS.map((item) => {
                                    const selected = topic === item.id;
                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            role="radio"
                                            aria-checked={selected}
                                            onClick={() => setTopic(item.id)}
                                            className={`px-3.5 py-2 rounded-full text-sm font-semibold transition-all cursor-pointer touch-manipulation border ${
                                                selected
                                                    ? 'bg-violet-600 text-white border-violet-600 shadow-sm'
                                                    : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-violet-300 dark:hover:border-violet-700'
                                            }`}
                                        >
                                            {item.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label
                                    htmlFor="contact-name"
                                    className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5"
                                >
                                    Your name <span className="font-normal text-slate-400">(optional)</span>
                                </label>
                                <input
                                    id="contact-name"
                                    name="name"
                                    type="text"
                                    maxLength={100}
                                    autoComplete="name"
                                    placeholder="e.g. Sarah"
                                    value={name}
                                    onChange={(e) => setNameInput(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/40 focus:border-violet-500 transition-colors"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="contact-email"
                                    className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5"
                                >
                                    Your email <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    id="contact-email"
                                    name="email"
                                    type="email"
                                    required
                                    maxLength={254}
                                    autoComplete="email"
                                    placeholder="you@example.com"
                                    value={email}
                                    onChange={(e) => setEmailInput(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/40 focus:border-violet-500 transition-colors"
                                />
                            </div>
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label
                                    htmlFor="contact-message"
                                    className="block text-sm font-bold text-slate-700 dark:text-slate-200"
                                >
                                    Message <span className="text-rose-500">*</span>
                                </label>
                                {message.length > 1500 && (
                                    <span className="text-xs text-slate-400">
                                        {message.length}/2000
                                    </span>
                                )}
                            </div>
                            <textarea
                                id="contact-message"
                                name="message"
                                required
                                rows={5}
                                maxLength={2000}
                                placeholder="Tell me what's on your mind — ideas, questions, bugs, or how you're using My Voice Board..."
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/40 focus:border-violet-500 transition-colors resize-y"
                            />
                        </div>

                        {error && (
                            <div
                                role="alert"
                                className="flex items-start gap-2.5 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 text-sm text-rose-700 dark:text-rose-300"
                            >
                                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                                <span>{error}</span>
                            </div>
                        )}

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                            <p className="text-xs text-slate-400 dark:text-slate-500">
                                Your email is only used so I can reply to you.
                            </p>
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white font-bold text-base shadow-lg shadow-violet-600/20 hover:shadow-violet-600/30 transition-all cursor-pointer touch-manipulation"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 size={18} className="animate-spin" />
                                        <span>Sending...</span>
                                    </>
                                ) : (
                                    <>
                                        <Send size={18} />
                                        <span>Send Message</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
