'use client';

import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import { LEGAL } from '@/lib/legal';

interface CopyEmailButtonProps {
    email?: string;
    className?: string;
    iconSize?: number;
}

export default function CopyEmailButton({
    email = LEGAL.supportEmail,
    className = '',
    iconSize = 15,
}: CopyEmailButtonProps) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(email);
            setCopied(true);
            toast.success('Email address copied');
            setTimeout(() => setCopied(false), 2500);
        } catch {
            toast.error(`Couldn't copy automatically — email is ${email}`);
        }
    };

    return (
        <button
            type="button"
            onClick={handleCopy}
            title={copied ? 'Copied!' : 'Copy email address'}
            aria-label={copied ? 'Email address copied' : `Copy ${email}`}
            className={`inline-flex items-center justify-center p-1.5 rounded-lg bg-white/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-violet-700 dark:hover:text-violet-300 border border-slate-200/80 dark:border-slate-700 shadow-xs transition-colors cursor-pointer touch-manipulation align-middle ${className}`}
        >
            {copied ? (
                <Check size={iconSize} className="text-emerald-600 dark:text-emerald-400" />
            ) : (
                <Copy size={iconSize} />
            )}
        </button>
    );
}
