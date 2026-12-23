import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Navigate, useNavigate } from 'react-router-dom';
import { Building, Shield, AlertCircle } from 'lucide-react';
import gsap from 'gsap';

export function formatAuthError(error: unknown): string {
    const err = error as { code?: string; message?: string };
    const code = err?.code || '';

    switch (code) {
        case 'auth/user-disabled':
            return 'This account has been disabled. Please contact the administrator.';
        case 'auth/unauthorized-domain': {
            const domain = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
            return `Domain "${domain}" is not authorized in Firebase Auth. Add it under Firebase Console > Authentication > Settings > Authorized domains.`;
        }
        case 'auth/network-request-failed':
            return 'Network error. Please check your internet connection and try again.';
        default:
            return err?.message || 'Authentication failed. Please try again.';
    }
}

function usePrefersReducedMotion(): boolean {
    const [prefersReduced, setPrefersReduced] = useState(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return false;
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    });

    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return;
        const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
        const onChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
        mql.addEventListener('change', onChange);
        return () => mql.removeEventListener('change', onChange);
    }, []);

    return prefersReduced;
}

export default function Login() {
    const { currentUser, loginWithGoogle } = useAuth();
    const navigate = useNavigate();
    const [generalError, setGeneralError] = useState('');
    const [isGoogleLoading, setIsGoogleLoading] = useState(false);
    const prefersReducedMotion = usePrefersReducedMotion();

    // Refs for GSAP choreography (transform, opacity, SVG only — 60fps)
    const containerRef = useRef<HTMLDivElement>(null);
    const orbTopRef = useRef<HTMLDivElement>(null);
    const orbBottomRef = useRef<HTMLDivElement>(null);
    const brandBadgeRef = useRef<HTMLDivElement>(null);
    const brandTitleRef = useRef<HTMLHeadingElement>(null);
    const brandSubRef = useRef<HTMLParagraphElement>(null);
    const brandCopyRef = useRef<HTMLDivElement>(null);

    const shieldRef = useRef<HTMLDivElement>(null);
    const cardTitleRef = useRef<HTMLHeadingElement>(null);
    const cardSubRef = useRef<HTMLParagraphElement>(null);
    const buttonWrapRef = useRef<HTMLDivElement>(null);
    const googleBtnRef = useRef<HTMLButtonElement>(null);
    const morphStageRef = useRef<HTMLDivElement>(null);
    const barLeftRef = useRef<SVGLineElement>(null);
    const barRightRef = useRef<SVGLineElement>(null);
    const exclamationRef = useRef<SVGGElement>(null);
    const statusLabelRef = useRef<HTMLParagraphElement>(null);
    const errorBannerRef = useRef<HTMLDivElement>(null);

    const activeTlRef = useRef<gsap.core.Timeline | null>(null);
    const windupTweenRef = useRef<gsap.core.Tween | null>(null);

    // Reactive navigation if currentUser is present
    useEffect(() => {
        if (currentUser) {
            navigate('/', { replace: true });
        }
    }, [currentUser, navigate]);

    // Entrance & ambient motion choreography
    useEffect(() => {
        if (currentUser) return;

        const ctx = gsap.context(() => {
            if (prefersReducedMotion) {
                gsap.fromTo(
                    [
                        brandBadgeRef.current,
                        brandTitleRef.current,
                        brandSubRef.current,
                        shieldRef.current,
                        cardTitleRef.current,
                        cardSubRef.current,
                        buttonWrapRef.current,
                    ],
                    { opacity: 0 },
                    { opacity: 1, duration: 0.25, ease: 'power2.out' }
                );
                return;
            }

            // Staggered entrance for branding + login card
            const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
            intro
                .from(brandBadgeRef.current, { y: 16, opacity: 0, duration: 0.5 })
                .from(brandTitleRef.current, { y: 20, opacity: 0, duration: 0.55 }, '-=0.35')
                .from(brandSubRef.current, { y: 16, opacity: 0, duration: 0.5 }, '-=0.35')
                .from(brandCopyRef.current, { opacity: 0, duration: 0.45 }, '-=0.3')
                .from(
                    shieldRef.current,
                    { scale: 0.72, y: 14, opacity: 0, duration: 0.55, ease: 'back.out(1.8)' },
                    0.12
                )
                .from(cardTitleRef.current, { y: 14, opacity: 0, duration: 0.45 }, 0.22)
                .from(cardSubRef.current, { y: 12, opacity: 0, duration: 0.45 }, 0.28)
                .from(
                    buttonWrapRef.current,
                    { y: 16, opacity: 0, scale: 0.97, duration: 0.5, ease: 'back.out(1.4)' },
                    0.34
                );

            // Subtle ambient floating for decorative emerald orbs
            gsap.to(orbTopRef.current, {
                y: 18,
                x: -12,
                scale: 1.05,
                duration: 6,
                ease: 'sine.inOut',
                yoyo: true,
                repeat: -1,
            });
            gsap.to(orbBottomRef.current, {
                y: -16,
                x: 14,
                scale: 1.06,
                duration: 7.5,
                ease: 'sine.inOut',
                yoyo: true,
                repeat: -1,
            });
        }, containerRef);

        return () => {
            ctx.revert();
            activeTlRef.current?.kill();
            windupTweenRef.current?.kill();
        };
    }, [currentUser, prefersReducedMotion]);

    // If already logged in, navigate to dashboard
    if (currentUser) {
        return <Navigate to="/" replace />;
    }

    const playLoadingMorph = () => {
        activeTlRef.current?.kill();
        windupTweenRef.current?.kill();

        if (prefersReducedMotion) {
            const tl = gsap.timeline();
            tl.to(googleBtnRef.current, { opacity: 0.65, duration: 0.18, ease: 'power2.out' });
            activeTlRef.current = tl;
            return;
        }

        gsap.set(morphStageRef.current, { opacity: 0 });
        gsap.set(barLeftRef.current, { x: 0, scaleX: 1, opacity: 1, svgOrigin: '160 28' });
        gsap.set(barRightRef.current, { x: 0, scaleX: 1, opacity: 1, svgOrigin: '160 28' });
        gsap.set(exclamationRef.current, {
            opacity: 0,
            scaleY: 0,
            y: 10,
            transformOrigin: '50% 100%',
        });

        const tl = gsap.timeline();
        tl.to(googleBtnRef.current, {
            scaleY: 0.1,
            scaleX: 0.64,
            backgroundColor: '#059669',
            borderColor: '#059669',
            duration: 0.34,
            ease: 'back.in(1.6)',
        })
            .set(morphStageRef.current, { opacity: 1 }, 0.3)
            .set(googleBtnRef.current, { opacity: 0 }, 0.32)
            .to(
                [barLeftRef.current, barRightRef.current],
                {
                    scaleX: 0.78,
                    duration: 0.36,
                    ease: 'back.inOut(2.2)',
                },
                0.32
            )
            .fromTo(
                statusLabelRef.current,
                { opacity: 0, y: 4 },
                { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' },
                0.35
            );

        tl.call(() => {
            windupTweenRef.current = gsap.to([barLeftRef.current, barRightRef.current], {
                scaleX: 0.94,
                duration: 0.5,
                ease: 'sine.inOut',
                yoyo: true,
                repeat: -1,
            });
        });

        activeTlRef.current = tl;
    };

    const playErrorRecovery = () => {
        activeTlRef.current?.kill();
        windupTweenRef.current?.kill();

        if (prefersReducedMotion) {
            const tl = gsap.timeline();
            tl.to(morphStageRef.current, { opacity: 0, duration: 0.15 })
                .to(googleBtnRef.current, { opacity: 1, duration: 0.18 }, 0.05)
                .fromTo(errorBannerRef.current, { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.1);
            activeTlRef.current = tl;
            return;
        }

        const tl = gsap.timeline();
        tl.to(statusLabelRef.current, { opacity: 0, duration: 0.15 }, 0)
            .to(
                barLeftRef.current,
                { x: -16, scaleX: 0.85, duration: 0.28, ease: 'back.out(1.7)' },
                0
            )
            .to(
                barRightRef.current,
                { x: 16, scaleX: 0.85, duration: 0.28, ease: 'back.out(1.7)' },
                0
            )
            .fromTo(
                exclamationRef.current,
                { opacity: 0, scaleY: 0, y: 10 },
                { opacity: 1, scaleY: 1, y: 0, duration: 0.36, ease: 'back.out(2.4)' },
                0.08
            )
            .to(
                [barLeftRef.current, barRightRef.current, exclamationRef.current],
                { opacity: 0, duration: 0.18, ease: 'power2.in' },
                0.58
            )
            .set(morphStageRef.current, { opacity: 0 }, 0.76)
            .set(googleBtnRef.current, { opacity: 1 }, 0.66)
            .to(
                googleBtnRef.current,
                {
                    scaleY: 1,
                    scaleX: 1,
                    backgroundColor: '#ffffff',
                    borderColor: '#e7e5e4',
                    duration: 0.38,
                    ease: 'back.out(1.4)',
                },
                0.68
            )
            .fromTo(
                errorBannerRef.current,
                { opacity: 0, y: -6 },
                { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out' },
                0.76
            );

        activeTlRef.current = tl;
    };

    // Handle Google Login via full-page redirect (no popup window)
    const handleGoogleLogin = async () => {
        setGeneralError('');
        setIsGoogleLoading(true);
        playLoadingMorph();
        try {
            await loginWithGoogle();
        } catch (err: unknown) {
            console.error('Google login failed:', err);
            setGeneralError(formatAuthError(err));
            setIsGoogleLoading(false);
            requestAnimationFrame(() => {
                playErrorRecovery();
            });
        }
    };

    return (
        <div ref={containerRef} className="min-h-screen flex flex-col md:flex-row bg-white">
            {/* Left Panel - Emerald Branding */}
            <div className="w-full md:w-1/2 bg-gradient-to-br from-emerald-50 via-emerald-50 to-emerald-100 p-8 md:p-12 lg:p-20 flex flex-col justify-between relative overflow-hidden">
                {/* Ambient Decorative Circles */}
                <div
                    ref={orbTopRef}
                    className="absolute top-0 right-0 w-96 h-96 bg-emerald-200/40 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"
                />
                <div
                    ref={orbBottomRef}
                    className="absolute bottom-0 left-0 w-72 h-72 bg-emerald-300/25 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none"
                />

                <div className="relative z-10">
                    <div
                        ref={brandBadgeRef}
                        className="flex items-center gap-3 text-emerald-800 mb-8 md:mb-12"
                    >
                        <div className="p-2.5 bg-white/85 rounded-xl backdrop-blur-sm shadow-sm ring-1 ring-black/5">
                            <Building size={24} className="text-emerald-700" />
                        </div>
                        <span className="font-bold tracking-tight text-lg">Munirathnam Illam</span>
                    </div>

                    <div className="space-y-4 md:space-y-6 max-w-lg">
                        <h1
                            ref={brandTitleRef}
                            className="text-3xl md:text-5xl font-black text-slate-900 tracking-tight leading-[1.15]"
                        >
                            Property Management System
                        </h1>
                        <p
                            ref={brandSubRef}
                            className="text-base md:text-lg text-slate-600 font-medium leading-relaxed"
                        >
                            Track tenants, rent payments, water meters, maintenance, and analytics from one unified dashboard.
                        </p>
                    </div>
                </div>

                <div
                    ref={brandCopyRef}
                    className="relative z-10 mt-8 md:mt-12 text-xs md:text-sm font-medium text-emerald-800/60"
                >
                    &copy; {new Date().getFullYear()} Munirathnam Illam. All rights reserved.
                </div>
            </div>

            {/* Right Panel - Login Card */}
            <div className="w-full md:w-1/2 p-6 md:p-12 flex items-center justify-center bg-white relative">
                {/* Mobile Safe Area Spacer */}
                <div className="absolute top-0 w-full h-[env(safe-area-inset-top)] bg-transparent md:hidden" />

                <div className="w-full max-w-md space-y-8">
                    {/* Header */}
                    <div className="text-center space-y-3">
                        <div
                            ref={shieldRef}
                            className="inline-flex p-3.5 bg-emerald-50 rounded-2xl ring-1 ring-emerald-100/80 shadow-sm"
                        >
                            <Shield className="w-8 h-8 text-emerald-600" />
                        </div>
                        <h2
                            ref={cardTitleRef}
                            className="text-2xl font-bold text-slate-900 tracking-tight"
                        >
                            Sign in to your account
                        </h2>
                        <p ref={cardSubRef} className="text-sm text-slate-500">
                            Access the property management dashboard
                        </p>
                    </div>

                    {/* General Error Banner */}
                    {generalError && (
                        <div
                            ref={errorBannerRef}
                            role="alert"
                            className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3 text-rose-800 text-sm"
                        >
                            <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                            <div className="space-y-1">
                                <p className="font-semibold">Sign-in notice</p>
                                <p className="text-rose-700 leading-relaxed">{generalError}</p>
                            </div>
                        </div>
                    )}

                    <div ref={buttonWrapRef} className="space-y-4 pt-2">
                        <div className="relative h-[58px] flex items-center justify-center">
                            {/* Google Sign In (Redirect-based, no popup) */}
                            <button
                                ref={googleBtnRef}
                                type="button"
                                onClick={handleGoogleLogin}
                                disabled={isGoogleLoading}
                                className="w-full h-[58px] flex items-center justify-center gap-3 px-6 bg-white border-2 border-stone-200 hover:border-emerald-300 hover:bg-emerald-50/40 hover:shadow-md rounded-2xl text-slate-800 font-bold text-sm transition-colors active:scale-[0.98] disabled:cursor-not-allowed group shadow-sm"
                            >
                                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                                    <path
                                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                        fill="#4285F4"
                                    />
                                    <path
                                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                        fill="#34A853"
                                    />
                                    <path
                                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                                        fill="#FBBC05"
                                    />
                                    <path
                                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                        fill="#EA4335"
                                    />
                                </svg>
                                <span>Continue with Google</span>
                            </button>

                            {/* Emerald GSAP Morphing Bar Stage */}
                            <div
                                ref={morphStageRef}
                                aria-hidden="true"
                                className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none opacity-0"
                            >
                                <svg
                                    width="320"
                                    height="56"
                                    viewBox="0 0 320 56"
                                    className="overflow-visible"
                                >
                                    <line
                                        ref={barLeftRef}
                                        x1="60"
                                        y1="28"
                                        x2="160"
                                        y2="28"
                                        stroke="#059669"
                                        strokeWidth="4.5"
                                        strokeLinecap="round"
                                    />
                                    <line
                                        ref={barRightRef}
                                        x1="160"
                                        y1="28"
                                        x2="260"
                                        y2="28"
                                        stroke="#059669"
                                        strokeWidth="4.5"
                                        strokeLinecap="round"
                                    />
                                    <g ref={exclamationRef} opacity="0">
                                        <line
                                            x1="160"
                                            y1="10"
                                            x2="160"
                                            y2="25"
                                            stroke="#e11d48"
                                            strokeWidth="4"
                                            strokeLinecap="round"
                                        />
                                        <circle cx="160" cy="32.5" r="2.2" fill="#e11d48" />
                                    </g>
                                </svg>
                            </div>
                        </div>

                        <p
                            ref={statusLabelRef}
                            aria-live="polite"
                            className="text-center text-xs font-semibold text-emerald-700 h-4 opacity-0"
                        >
                            {isGoogleLoading ? 'Redirecting to Google...' : ''}
                        </p>

                        <p className="text-center text-xs text-slate-400 font-medium pt-1">
                            Encrypted &amp; secure session with Firebase
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
