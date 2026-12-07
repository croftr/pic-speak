'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { SignedOut, SignInButton, useAuth, useUser } from '@clerk/nextjs';
import { Globe, Grid, Sparkles, Play, Camera, Mic, Hand, Volume2 } from 'lucide-react';
import { useOfflineAuth } from '@/hooks/useOfflineAuth';
import { clsx } from 'clsx';
import Image from 'next/image';
import PromoVideoModal from '@/components/marketing/PromoVideoModal';

interface DemoCardItem {
  id: string;
  label: string;
  imageUrl: string;
  audioUrl: string;
  accentClass: string;
  playingRingClass: string;
}

const HERO_DEMO_CARDS: DemoCardItem[] = [
  {
    id: 'demo-hello',
    label: 'Hello',
    imageUrl: '/prebuilt/hello.webp',
    audioUrl: '/prebuilt/hello.mp3',
    accentClass: 'hover:border-amber-300 dark:hover:border-amber-600',
    playingRingClass: 'ring-4 ring-amber-400/60 border-amber-400 scale-[1.03]',
  },
  {
    id: 'demo-water',
    label: 'Water',
    imageUrl: '/prebuilt/water.webp',
    audioUrl: '/prebuilt/water.wav',
    accentClass: 'hover:border-sky-300 dark:hover:border-sky-600',
    playingRingClass: 'ring-4 ring-sky-400/60 border-sky-400 scale-[1.03]',
  },
  {
    id: 'demo-play',
    label: 'Play',
    imageUrl: '/prebuilt/play.webp',
    audioUrl: '/prebuilt/play.wav',
    accentClass: 'hover:border-emerald-300 dark:hover:border-emerald-600',
    playingRingClass: 'ring-4 ring-emerald-400/60 border-emerald-400 scale-[1.03]',
  },
];

// NavCard Component for consistent, big, friendly buttons
interface NavCardProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  label: string;
  description: string;
  iconBgClass: string;
  colorClass: string;
  delay?: number;
  href?: string;
  className?: string;
  as?: 'button' | 'div';
}

function NavCard({ icon, label, description, iconBgClass, colorClass, delay = 0, href, className, style, as = 'button', ...props }: NavCardProps) {
  const content = (
    <div className="flex flex-row sm:flex-col items-center sm:justify-center gap-4 sm:gap-0 p-5 sm:p-6 h-full w-full pointer-events-none text-left sm:text-center">
      <div className={clsx(
        "flex items-center justify-center w-16 h-16 sm:w-24 sm:h-24 rounded-2xl sm:rounded-3xl flex-shrink-0 sm:mb-4",
        "transform transition-transform group-hover:scale-110 group-hover:-rotate-3 duration-300",
        iconBgClass
      )}>
        {icon}
      </div>
      <div className="min-w-0">
        <span className="block text-xl sm:text-2xl font-display font-extrabold text-slate-800 dark:text-white">
          {label}
        </span>
        <span className="block text-sm sm:text-base text-slate-500 dark:text-slate-400 font-medium mt-0.5 sm:mt-1">
          {description}
        </span>
      </div>
    </div>
  );

  const containerClasses = clsx(
    "relative group w-full sm:aspect-square sm:max-w-sm mx-auto",
    "rounded-3xl shadow-lg shadow-slate-900/5 hover:shadow-xl transition-all duration-300",
    "border border-slate-200/80 dark:border-white/10",
    "hover:-translate-y-1.5 active:scale-[0.98] touch-manipulation",
    "bg-white dark:bg-slate-800/80 backdrop-blur-sm",
    colorClass,
    "animate-in fade-in zoom-in duration-500 fill-mode-backwards",
    className
  );

  const combinedStyle = { animationDelay: `${delay}ms`, ...style };

  if (href) {
    return (
      <Link href={href} className={containerClasses} style={combinedStyle}>
        {content}
      </Link>
    );
  }

  const Component = as;

  return (
    <Component type={as === 'button' ? "button" : undefined} className={containerClasses} style={combinedStyle} {...(props as React.HTMLAttributes<HTMLElement>)}>
      {content}
    </Component>
  );
}

// Small "how it works" step shown to visitors
function Step({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
      <span className="flex items-center justify-center w-9 h-9 rounded-full bg-white dark:bg-slate-800 shadow-sm border border-slate-200/80 dark:border-white/10 flex-shrink-0">
        {icon}
      </span>
      <span className="text-sm font-semibold">{text}</span>
    </div>
  );
}

export default function HomeClient({ initialSignedIn }: { initialSignedIn: boolean }) {
  const [isPromoOpen, setIsPromoOpen] = useState(false);
  const [playingCardId, setPlayingCardId] = useState<string | null>(null);
  const [hasTappedDemo, setHasTappedDemo] = useState(false);
  const demoAudioRef = useRef<HTMLAudioElement | null>(null);

  const { isLoaded } = useAuth();
  // Offline-aware: keeps "My Boards" reachable with no connection, when
  // Clerk can't confirm the session but the user's boards are cached.
  const { isSignedIn: liveSignedIn } = useOfflineAuth();
  // The server already decided which hero variant to render — trusting its
  // answer until clerk-js finishes loading keeps the initial HTML stable
  // (no signed-out → signed-in hero swap, which showed up as CLS). When
  // Clerk can't load offline, still honor the remembered offline auth state.
  const isSignedIn = isLoaded ? liveSignedIn : (initialSignedIn || liveSignedIn);
  // May be null while Clerk loads or offline — greeting falls back to a
  // nameless "Welcome back" in that case.
  const { user } = useUser();

  const handlePlayDemoCard = (card: DemoCardItem) => {
    setHasTappedDemo(true);
    if (demoAudioRef.current) {
      demoAudioRef.current.pause();
      demoAudioRef.current.currentTime = 0;
    }
    setPlayingCardId(card.id);
    try {
      const audio = new Audio(card.audioUrl);
      demoAudioRef.current = audio;
      audio.onended = () => setPlayingCardId((prev) => (prev === card.id ? null : prev));
      audio.onerror = () => setPlayingCardId((prev) => (prev === card.id ? null : prev));
      audio.play().catch(() => {
        setTimeout(() => setPlayingCardId((prev) => (prev === card.id ? null : prev)), 700);
      });
    } catch {
      setTimeout(() => setPlayingCardId((prev) => (prev === card.id ? null : prev)), 700);
    }
  };

  return (
    <main className="min-h-[calc(100vh-64px)] flex flex-col items-center justify-center p-4 py-10">

      <div className="w-full max-w-4xl mx-auto flex flex-col items-center gap-8 sm:gap-12">

        {/* Logo / Header Area — full hero pitch for visitors, compact tagline for
            signed-in users (the header already carries the branding for them) */}
        {isSignedIn ? (
          <div className="text-center space-y-2 animate-in slide-in-from-top-10 duration-700">
            <h1 className="text-3xl sm:text-4xl font-display font-black text-slate-800 dark:text-white tracking-tight">
              {user?.firstName ? `Hello, ${user.firstName}!` : 'Welcome back!'}
            </h1>
            <p className="text-lg sm:text-xl text-slate-600 dark:text-slate-400 font-medium max-w-md mx-auto">
              Pick a board and start talking.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setIsPromoOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300 transition-colors"
              >
                <Play size={12} className="fill-current" />
                <span>Watch 90-sec tour</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center space-y-4 animate-in slide-in-from-top-10 duration-700 w-full">
            <div className="w-24 h-24 sm:w-32 sm:h-32 mx-auto bg-white dark:bg-slate-800 rounded-3xl shadow-lg shadow-violet-500/10 flex items-center justify-center p-4 transform -rotate-3 hover:rotate-0 transition-transform duration-500">
              <Image src="/logo.svg" alt="My Voice Board Logo" width={100} height={100} className="w-full h-full" priority />
            </div>
            <h1 className="text-4xl sm:text-5xl font-display font-black text-slate-800 dark:text-white tracking-tight">
              My Voice Board
            </h1>
            <p className="text-lg sm:text-xl text-slate-600 dark:text-slate-400 font-medium max-w-md mx-auto text-balance">
              Picture boards made from your own photos and voice.
              Tap a card — it speaks.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 pt-2">
              <Step icon={<Camera className="w-4 h-4 text-violet-500" />} text="Add your photos" />
              <Step icon={<Mic className="w-4 h-4 text-rose-500" />} text="Record your voice" />
              <Step icon={<Hand className="w-4 h-4 text-teal-500" />} text="Tap to talk" />
            </div>

            {/* Live Interactive 3-Card Preview */}
            <div
              data-testid="hero-demo-strip"
              className="pt-4 max-w-md mx-auto w-full"
            >
              <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400 mb-2.5 flex items-center justify-center gap-1.5">
                <Volume2 className="w-4 h-4 animate-pulse" />
                <span>Tap a card to hear it speak</span>
              </p>
              <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                {HERO_DEMO_CARDS.map((card) => {
                  const isPlaying = playingCardId === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      data-testid="hero-demo-card"
                      data-playing={isPlaying ? 'true' : 'false'}
                      onClick={() => handlePlayDemoCard(card)}
                      className={clsx(
                        "group relative flex flex-col items-center bg-white dark:bg-slate-800/90 rounded-2xl p-2 sm:p-3 border-2 border-slate-200/80 dark:border-white/10 shadow-md hover:shadow-lg transition-all duration-200 touch-manipulation cursor-pointer active:scale-95",
                        card.accentClass,
                        isPlaying && card.playingRingClass
                      )}
                    >
                      <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-900 mb-1.5 sm:mb-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={card.imageUrl}
                          alt={card.label}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <span
                          className={clsx(
                            "absolute top-1.5 right-1.5 w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center shadow-sm transition-colors",
                            isPlaying
                              ? "bg-violet-600 text-white animate-bounce"
                              : "bg-white/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 group-hover:bg-violet-600 group-hover:text-white"
                          )}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </span>
                      </div>
                      <span className="font-display font-extrabold text-sm sm:text-base text-slate-800 dark:text-white">
                        {card.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {hasTappedDemo && (
                <div className="mt-3 p-3 rounded-2xl bg-violet-50/90 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800/60 text-xs sm:text-sm text-slate-700 dark:text-slate-200 animate-in fade-in slide-in-from-top-2 duration-300 flex flex-col sm:flex-row items-center justify-between gap-2">
                  <span className="font-medium text-center sm:text-left">
                    Imagine this with <strong>your own photos</strong> &amp; <strong>your voice</strong>!
                  </span>
                  <SignedOut>
                    <SignInButton mode="modal" forceRedirectUrl="/my-boards" signUpForceRedirectUrl="/my-boards">
                      <button
                        type="button"
                        className="px-3.5 py-1.5 rounded-full bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs whitespace-nowrap shadow-sm transition-colors cursor-pointer touch-manipulation"
                      >
                        Make Yours Free →
                      </button>
                    </SignInButton>
                  </SignedOut>
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setIsPromoOpen(true)}
                className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-violet-600 hover:bg-violet-700 text-white font-bold text-sm shadow-md shadow-violet-600/25 hover:shadow-violet-600/40 hover:-translate-y-0.5 active:translate-y-0 transition-all touch-manipulation group"
              >
                <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Play size={11} className="fill-white text-white ml-0.5" />
                </div>
                <span>Watch 90-sec Tour</span>
              </button>
            </div>
          </div>
        )}

        {/* Action Grid */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-8 sm:px-4">

          {isSignedIn && (
            <NavCard
              href="/my-boards"
              icon={<Grid size={40} className="text-violet-600 dark:text-violet-300" />}
              iconBgClass="bg-violet-100 dark:bg-violet-900/40"
              label="My Boards"
              description="Open or edit your boards"
              colorClass="hover:border-violet-300 dark:hover:border-violet-700 hover:ring-4 ring-violet-400/20"
              delay={100}
            />
          )}

          {!isSignedIn && (
            <NavCard
              href="/board/starter-template"
              icon={<Play size={40} className="text-orange-500 dark:text-orange-300" />}
              iconBgClass="bg-orange-100 dark:bg-orange-900/40"
              label="Try a Board"
              description="See how it works — no sign-up"
              colorClass="hover:border-orange-300 dark:hover:border-orange-700 hover:ring-4 ring-orange-400/20"
              delay={100}
            />
          )}

          <NavCard
            href="/public-boards"
            icon={<Globe size={40} className="text-sky-600 dark:text-sky-300" />}
            iconBgClass="bg-sky-100 dark:bg-sky-900/40"
            label="Explore Boards"
            description="Ready-made boards from the community"
            colorClass="hover:border-sky-300 dark:hover:border-sky-700 hover:ring-4 ring-sky-400/20"
            delay={200}
          />

          <SignedOut>
            <SignInButton mode="modal" forceRedirectUrl="/my-boards" signUpForceRedirectUrl="/my-boards">
              <NavCard
                as="div"
                icon={<Sparkles size={40} className="text-emerald-600 dark:text-emerald-300" />}
                iconBgClass="bg-emerald-100 dark:bg-emerald-900/40"
                label="Create Your Free Board"
                description="Start from a template or add your own photos & voice"
                colorClass="hover:border-emerald-300 dark:hover:border-emerald-700 hover:ring-4 ring-emerald-400/20"
                delay={300}
                className="sm:col-span-2 sm:aspect-auto cursor-pointer"
              />
            </SignInButton>
          </SignedOut>
        </div>

        {/* What / who / how — server-rendered copy for visitors (and crawlers);
            signed-in users get a launcher, not a pitch */}
        {!isSignedIn && (
          <section className="w-full max-w-2xl mx-auto mt-6 sm:mt-10 space-y-8 text-left animate-in fade-in duration-1000 delay-500">
            <div className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-display font-extrabold text-slate-800 dark:text-white">
                What is My Voice Board?
              </h2>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                My Voice Board is a free AAC (augmentative and alternative communication) app for
                building picture communication boards. Instead of generic symbol libraries, cards are
                made from your own photos — the actual cup, the real bedroom, the family dog — and
                speak in a voice your child already knows, because you record it yourself. Tap a
                card and it talks.
              </p>
            </div>
            <div className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-display font-extrabold text-slate-800 dark:text-white">
                Who is it for?
              </h2>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                It&apos;s built for non-verbal and minimally verbal children — including{' '}
                <Link href="/use-cases/autism-communication" className="text-violet-600 dark:text-violet-400 font-semibold hover:underline">
                  autistic children who use PECS-style picture exchange
                </Link>
                {' '}— and for adults rebuilding speech{' '}
                <Link href="/use-cases/stroke-recovery" className="text-violet-600 dark:text-violet-400 font-semibold hover:underline">
                  after a stroke or with aphasia
                </Link>
                . Parents, teachers, speech and language therapists, and carers can build a board in
                minutes on any phone or tablet — no training, no dedicated device, and{' '}
                <Link href="/about" className="text-violet-600 dark:text-violet-400 font-semibold hover:underline">
                  no subscriptions or fees
                </Link>
                .
              </p>
            </div>
            <div className="space-y-3">
              <h2 className="text-xl sm:text-2xl font-display font-extrabold text-slate-800 dark:text-white">
                Made for real, everyday use
              </h2>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Install it like an app and boards keep working offline — in the car, at school, or
                anywhere without signal. A lockable use mode keeps little hands on the board instead
                of wandering off into other apps. And you don&apos;t have to start from scratch:{' '}
                <Link href="/public-boards" className="text-violet-600 dark:text-violet-400 font-semibold hover:underline">
                  explore ready-made boards
                </Link>
                {' '}shared by other families and copy one as your starting point.
              </p>
            </div>
          </section>
        )}

        {/* Footer/Info */}
        <div className="mt-4 sm:mt-8 flex flex-col items-center gap-2 text-center text-slate-400 text-sm animate-in fade-in duration-1000 delay-500">
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-1">
            <Link href="/about" className="hover:text-slate-600 dark:hover:text-slate-300 transition-colors underline underline-offset-4 decoration-slate-300 dark:decoration-slate-700">
              About
            </Link>
            <Link href="/contact" className="hover:text-slate-600 dark:hover:text-slate-300 transition-colors underline underline-offset-4 decoration-slate-300 dark:decoration-slate-700">
              Contact
            </Link>
            <Link href="/privacy" className="hover:text-slate-600 dark:hover:text-slate-300 transition-colors underline underline-offset-4 decoration-slate-300 dark:decoration-slate-700">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-slate-600 dark:hover:text-slate-300 transition-colors underline underline-offset-4 decoration-slate-300 dark:decoration-slate-700">
              Terms
            </Link>
            <Link href="/delete-account" className="hover:text-slate-600 dark:hover:text-slate-300 transition-colors underline underline-offset-4 decoration-slate-300 dark:decoration-slate-700">
              Delete Account
            </Link>
          </div>
          <div className="flex gap-4 mt-2">
            <Link href="/use-cases/autism-communication" className="hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
              For Autism & PECS
            </Link>
            <Link href="/use-cases/stroke-recovery" className="hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
              For Stroke & Aphasia
            </Link>
          </div>
        </div>

      </div>

      <PromoVideoModal isOpen={isPromoOpen} onClose={() => setIsPromoOpen(false)} />
    </main>
  );
}
