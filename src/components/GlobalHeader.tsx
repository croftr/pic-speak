'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserButton, SignedIn, SignedOut, SignInButton, useUser } from '@clerk/nextjs';
import { Grid, Globe, Info, Shield, MessageCircle } from 'lucide-react';
import { useOfflineAuth } from '@/hooks/useOfflineAuth';
import { useLockMode } from '@/contexts/LockModeContext';
import Image from 'next/image';

const ADMIN_EMAILS = [
    'angelajanecroft@gmail.com',
    ...(process.env.NEXT_PUBLIC_ADMIN_EMAILS?.split(',').map(e => e.trim().toLowerCase()).filter(Boolean) || []),
];

export default function GlobalHeader() {
    const [isVisible, setIsVisible] = useState(true);
    const [lastScrollY, setLastScrollY] = useState(0);
    const pathname = usePathname();
    const { user } = useUser();
    // Offline-aware: keep the My Boards link visible when the user's boards
    // are cached but Clerk can't confirm the session without a connection.
    const { isSignedIn } = useOfflineAuth();
    const { lockedBoardId } = useLockMode();

    const isUserAdmin = user?.emailAddresses.some(
        e => ADMIN_EMAILS.includes(e.emailAddress.toLowerCase())
    ) ?? false;

    useEffect(() => {
        const handleScroll = () => {
            const currentScrollY = window.scrollY;

            // Show header when scrolling up, hide when scrolling down
            if (currentScrollY < lastScrollY || currentScrollY < 10) {
                setIsVisible(true);
            } else if (currentScrollY > lastScrollY && currentScrollY > 80) {
                setIsVisible(false);
            }

            setLastScrollY(currentScrollY);
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, [lastScrollY]);

    const isActive = (path: string) => pathname === path || pathname.startsWith(path + '/');

    // Scoped to the locked board's own route — a stale lockedBoardId (e.g. the
    // user navigated away without unlocking) must not hide the header everywhere.
    if (lockedBoardId && pathname === `/board/${lockedBoardId}`) return null;

    return (
        <header
            className={`fixed top-0 left-0 right-0 z-50 transition-transform duration-300 ${isVisible ? 'translate-y-0' : '-translate-y-full'
                }`}
        >
            <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-800 shadow-sm">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 relative flex items-center justify-between">
                    {/* Logo - left */}
                    <Link
                        href="/"
                        className="flex items-center gap-2 hover:opacity-80 transition-opacity"
                    >
                        <div className="relative w-8 h-8 sm:w-10 sm:h-10">
                            <Image
                                src="/logo.svg"
                                alt="My Voice Board Logo"
                                width={100}
                                height={100}
                                className="object-contain"
                            />
                        </div>
                        <span className="text-lg sm:text-xl font-display font-black tracking-tight text-gray-900 dark:text-white">
                            My Voice Board
                        </span>
                    </Link>

                    {/* Desktop Nav Links - absolutely centered */}
                    <nav className="hidden sm:flex items-center gap-1 absolute left-1/2 -translate-x-1/2">
                        {isSignedIn && (
                            <Link
                                href="/my-boards"
                                className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold transition-colors ${isActive('/my-boards')
                                    ? 'bg-primary/10 text-primary'
                                    : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800'
                                    }`}
                            >
                                <Grid className="w-4 h-4" />
                                My Boards
                            </Link>
                        )}
                        <Link
                            href="/public-boards"
                            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold transition-colors ${isActive('/public-boards')
                                ? 'bg-primary/10 text-primary'
                                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800'
                                }`}
                        >
                            <Globe className="w-4 h-4" />
                            Explore
                        </Link>
                        <Link
                            href="/about"
                            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold transition-colors ${isActive('/about')
                                ? 'bg-primary/10 text-primary'
                                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-800'
                                }`}
                        >
                            <Info className="w-4 h-4" />
                            About
                        </Link>
                    </nav>

                    {/* User Menu - right */}
                    <div className="flex items-center gap-3">
                        <SignedIn>
                            <UserButton
                                appearance={{
                                    elements: {
                                        avatarBox: 'w-8 h-8 sm:w-9 sm:h-9'
                                    }
                                }}
                            >
                                <UserButton.MenuItems>
                                    <UserButton.Link
                                        label="Contact & Feedback"
                                        labelIcon={<MessageCircle className="w-4 h-4" />}
                                        href="/contact"
                                    />
                                    {isUserAdmin && (
                                        <UserButton.Link
                                            label="Admin"
                                            labelIcon={<Shield className="w-4 h-4" />}
                                            href="/admin"
                                        />
                                    )}
                                </UserButton.MenuItems>
                            </UserButton>
                        </SignedIn>
                        <SignedOut>
                            <SignInButton mode="modal" forceRedirectUrl="/my-boards" signUpForceRedirectUrl="/my-boards">
                                <button className="px-4 sm:px-5 py-2 font-bold text-sm bg-primary text-primary-foreground rounded-full shadow-md shadow-primary/20 hover:bg-primary/90 transition-all touch-manipulation">
                                    Log in
                                </button>
                            </SignInButton>
                        </SignedOut>
                    </div>
                </div>
            </div>
        </header>
    );
}
