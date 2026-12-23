import React, { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_CHECKING_MS = 900;

// Matching 3-point path syntax (M x1 y1 L x2 y2 L x3 y3) for smooth 60fps GSAP SVG morphing
const PATH_BAR = 'M 56 32 L 160 32 L 264 32';
const PATH_FOLD = 'M 116 31 L 154 45 L 204 17';
const PATH_CHECK = 'M 134 33 L 152 50 L 188 14';

function usePrefersReducedMotion() {
    const [prefersReduced, setPrefersReduced] = useState(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return false;
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    });

    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return;
        const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
        const onChange = (event) => setPrefersReduced(event.matches);
        mql.addEventListener('change', onChange);
        return () => mql.removeEventListener('change', onChange);
    }, []);

    return prefersReduced;
}

/**
 * Apple-style animated email login component driven by a 4-state GSAP timeline:
 * idle -> checking -> success / error.
 *
 * Props:
 * - onSubmitEmail: async (email: string) => { ok?: boolean, message?: string } | void
 *   Throw an Error or return { ok: false, message } to trigger the error state.
 * - onGoogleSignIn: () => void
 * - appName: string (default: 'Acme')
 * - logo: ReactNode (optional custom mark)
 * - initialEmail: string (optional)
 */
export default function EmailLogin({
    onSubmitEmail,
    onGoogleSignIn,
    appName = 'Monolith',
    logo,
    initialEmail = '',
    forceFullMotion = false,
}) {
    const inputId = useId();
    const errorId = useId();

    const [email, setEmail] = useState(initialEmail);
    const [status, setStatus] = useState('idle'); // 'idle' | 'checking' | 'success' | 'error'
    const [errorMessage, setErrorMessage] = useState('');
    const [isFocused, setIsFocused] = useState(false);
    const [submittedEmail, setSubmittedEmail] = useState('');

    const osReducedMotion = usePrefersReducedMotion();
    const prefersReducedMotion = forceFullMotion ? false : osReducedMotion;
    const isEmailValid = EMAIL_REGEX.test(email.trim());

    // DOM refs for GSAP (transform, opacity, and SVG path only — no layout thrash)
    const inputRef = useRef(null);
    const pillRef = useRef(null);
    const arrowBtnRef = useRef(null);
    const pourTextRef = useRef(null);

    const morphStageRef = useRef(null);
    const barLeftRef = useRef(null);
    const barRightRef = useRef(null);
    const checkPathRef = useRef(null);
    const exclamationRef = useRef(null);

    const headingIdleRef = useRef(null);
    const headingSuccessRef = useRef(null);
    const subtextIdleRef = useRef(null);
    const subtextSuccessRef = useRef(null);
    const resetBtnRef = useRef(null);
    const errorMsgRef = useRef(null);

    const activeTimelineRef = useRef(null);
    const windupTweenRef = useRef(null);
    const isMountedRef = useRef(true);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
            activeTimelineRef.current?.kill();
            windupTweenRef.current?.kill();
        };
    }, []);

    // Idle state: slide submit arrow in/out when email validity changes
    useEffect(() => {
        if (status !== 'idle' && status !== 'error') return;
        const btn = arrowBtnRef.current;
        if (!btn) return;

        if (prefersReducedMotion) {
            gsap.to(btn, {
                opacity: isEmailValid ? 1 : 0,
                scale: 1,
                x: 0,
                duration: 0.15,
                ease: 'power2.out',
                overwrite: 'auto',
            });
            return;
        }

        if (isEmailValid) {
            gsap.to(btn, {
                opacity: 1,
                x: 0,
                scale: 1,
                duration: 0.36,
                ease: 'back.out(2)',
                overwrite: 'auto',
            });
        } else {
            gsap.to(btn, {
                opacity: 0,
                x: 14,
                scale: 0.8,
                duration: 0.22,
                ease: 'power2.in',
                overwrite: 'auto',
            });
        }
    }, [isEmailValid, status, prefersReducedMotion]);

    const killAnimations = () => {
        activeTimelineRef.current?.kill();
        windupTweenRef.current?.kill();
        activeTimelineRef.current = null;
        windupTweenRef.current = null;
    };

    const playCheckingAnimation = () => {
        killAnimations();

        if (prefersReducedMotion) {
            const tl = gsap.timeline();
            tl.to(pillRef.current, {
                opacity: 0.65,
                duration: 0.18,
                ease: 'power2.out',
            });
            activeTimelineRef.current = tl;
            return;
        }

        // Reset morph stage elements to starting bar geometry
        gsap.set(morphStageRef.current, { opacity: 0, scale: 1 });
        gsap.set(barLeftRef.current, {
            x: 0,
            scaleX: 1,
            opacity: 1,
            svgOrigin: '160 32',
        });
        gsap.set(barRightRef.current, {
            x: 0,
            scaleX: 1,
            opacity: 1,
            svgOrigin: '160 32',
        });
        gsap.set(checkPathRef.current, {
            opacity: 0,
            attr: { d: PATH_BAR },
            stroke: '#111111',
        });
        gsap.set(exclamationRef.current, {
            opacity: 0,
            scaleY: 0,
            y: 10,
            transformOrigin: '50% 100%',
        });
        gsap.set(pourTextRef.current, {
            opacity: 0,
            x: 0,
            scaleX: 1,
            scaleY: 1,
        });

        const tl = gsap.timeline();

        // 1. Hide arrow & error message, collapse pill into a single horizontal bar
        if (errorMsgRef.current) {
            tl.to(
                errorMsgRef.current,
                { opacity: 0, y: -4, duration: 0.16, ease: 'power2.in' },
                0
            );
        }

        tl.to(
            arrowBtnRef.current,
            { opacity: 0, scale: 0.7, duration: 0.18, ease: 'power2.in' },
            0
        )
            .to(
                inputRef.current,
                { opacity: 0, duration: 0.16, ease: 'power2.in' },
                0
            )
            // Morph the pill container itself into a sleek horizontal bar
            .to(
                pillRef.current,
                {
                    scaleY: 0.085,
                    scaleX: 0.62,
                    backgroundColor: '#111111',
                    borderColor: '#111111',
                    duration: 0.34,
                    ease: 'back.in(1.6)',
                },
                0.04
            )
            // Hand off to crisp SVG horizontal bar at exact center
            .set(morphStageRef.current, { opacity: 1 }, 0.34)
            .set(pillRef.current, { opacity: 0 }, 0.36)
            // Spring wind-up: slight compression with anticipation easing
            .to(
                [barLeftRef.current, barRightRef.current],
                {
                    scaleX: 0.78,
                    duration: 0.38,
                    ease: 'back.inOut(2.4)',
                },
                0.36
            );

        // Subtle continuous spring breathing while request remains in flight beyond 900ms
        tl.call(() => {
            if (!isMountedRef.current) return;
            windupTweenRef.current = gsap.to([barLeftRef.current, barRightRef.current], {
                scaleX: 0.92,
                duration: 0.48,
                ease: 'sine.inOut',
                yoyo: true,
                repeat: -1,
            });
        });

        activeTimelineRef.current = tl;
    };

    const playSuccessAnimation = (targetEmail) => {
        killAnimations();

        if (prefersReducedMotion) {
            const tl = gsap.timeline();
            tl.set(checkPathRef.current, {
                opacity: 1,
                attr: { d: PATH_CHECK },
                stroke: '#16a34a',
            })
                .set([barLeftRef.current, barRightRef.current], { opacity: 0 })
                .to(pillRef.current, { opacity: 0, duration: 0.15, ease: 'power2.out' }, 0)
                .to(morphStageRef.current, { opacity: 1, duration: 0.2, ease: 'power2.out' }, 0.05)
                .to(
                    [headingIdleRef.current, subtextIdleRef.current],
                    { opacity: 0, duration: 0.16, ease: 'power2.out' },
                    0
                )
                .to(
                    [headingSuccessRef.current, subtextSuccessRef.current],
                    { opacity: 1, duration: 0.2, ease: 'power2.out' },
                    0.12
                )
                .to(resetBtnRef.current, { opacity: 1, duration: 0.2, ease: 'power2.out' }, 0.18);
            activeTimelineRef.current = tl;
            return;
        }

        // Total success sequence ~1.2s
        const tl = gsap.timeline();

        // Prepare email text pour layer & SVG checkmark path starting from bar
        gsap.set(pourTextRef.current, {
            opacity: 0.9,
            x: -36,
            y: 0,
            scale: 0.95,
            transformOrigin: '50% 50%',
        });
        gsap.set(checkPathRef.current, {
            opacity: 1,
            attr: { d: PATH_BAR },
            stroke: '#111111',
        });
        gsap.set([barLeftRef.current, barRightRef.current], { opacity: 0 });

        // 1. Email text visually pours into the center fold vertex (0.0s -> 0.42s)
        tl.to(
            pourTextRef.current,
            {
                x: -4,
                y: 10,
                scale: 0.2,
                opacity: 0,
                duration: 0.4,
                ease: 'power3.in',
            },
            0
        )
            // 2. Bar folds at its centre (0.08s -> 0.34s)
            .to(
                checkPathRef.current,
                {
                    attr: { d: PATH_FOLD },
                    stroke: '#15803d',
                    duration: 0.26,
                    ease: 'back.in(1.8)',
                },
                0.08
            )
            // 3. Morphs into large green checkmark with spring physics (0.34s -> 0.92s)
            .to(
                checkPathRef.current,
                {
                    attr: { d: PATH_CHECK },
                    stroke: '#16a34a',
                    duration: 0.58,
                    ease: 'elastic.out(1, 0.58)',
                },
                0.34
            )
            // 4. Heading & subtext crossfade in sync with checkmark morph
            .to(
                [headingIdleRef.current, subtextIdleRef.current],
                {
                    opacity: 0,
                    y: -6,
                    duration: 0.22,
                    ease: 'power2.in',
                },
                0.2
            )
            .fromTo(
                [headingSuccessRef.current, subtextSuccessRef.current],
                { opacity: 0, y: 8 },
                {
                    opacity: 1,
                    y: 0,
                    duration: 0.4,
                    stagger: 0.06,
                    ease: 'power3.out',
                },
                0.42
            )
            // 5. "Use a different email" fades in below (0.82s -> 1.16s)
            .fromTo(
                resetBtnRef.current,
                { opacity: 0, y: 6 },
                {
                    opacity: 1,
                    y: 0,
                    duration: 0.34,
                    ease: 'power2.out',
                },
                0.82
            );

        activeTimelineRef.current = tl;
        void targetEmail;
    };

    const playErrorAnimation = () => {
        killAnimations();

        if (prefersReducedMotion) {
            const tl = gsap.timeline({
                onComplete: () => {
                    if (inputRef.current) {
                        inputRef.current.focus();
                        inputRef.current.select();
                    }
                },
            });
            tl.to(morphStageRef.current, { opacity: 0, duration: 0.14, ease: 'power2.out' }, 0)
                .to(pillRef.current, { opacity: 1, duration: 0.18, ease: 'power2.out' }, 0.05)
                .to(inputRef.current, { opacity: 1, duration: 0.18, ease: 'power2.out' }, 0.05)
                .fromTo(
                    errorMsgRef.current,
                    { opacity: 0 },
                    { opacity: 1, duration: 0.2, ease: 'power2.out' },
                    0.1
                );
            activeTimelineRef.current = tl;
            return;
        }

        const tl = gsap.timeline({
            onComplete: () => {
                if (inputRef.current) {
                    inputRef.current.focus();
                    inputRef.current.select();
                }
            },
        });

        // 1. Bar's seam opens in the middle (two halves part smoothly)
        tl.to(
            barLeftRef.current,
            {
                x: -16,
                scaleX: 0.86,
                duration: 0.28,
                ease: 'back.out(1.7)',
            },
            0
        )
            .to(
                barRightRef.current,
                {
                    x: 16,
                    scaleX: 0.86,
                    duration: 0.28,
                    ease: 'back.out(1.7)',
                },
                0
            )
            // 2. Red "!" stands up from the center seam
            .fromTo(
                exclamationRef.current,
                { opacity: 0, scaleY: 0, y: 10 },
                {
                    opacity: 1,
                    scaleY: 1,
                    y: 0,
                    duration: 0.36,
                    ease: 'back.out(2.4)',
                },
                0.08
            )
            // Hold briefly so the red "!" reads cleanly (no shake!)
            .to(
                [barLeftRef.current, barRightRef.current, exclamationRef.current],
                {
                    opacity: 0,
                    duration: 0.18,
                    ease: 'power2.in',
                },
                0.58
            )
            .set(morphStageRef.current, { opacity: 0 }, 0.76)
            // 3. Reopen input pill with text intact
            .set(pillRef.current, { opacity: 1 }, 0.66)
            .to(
                pillRef.current,
                {
                    scaleY: 1,
                    scaleX: 1,
                    backgroundColor: '#ffffff',
                    borderColor: '#dc2626',
                    duration: 0.38,
                    ease: 'back.out(1.4)',
                },
                0.68
            )
            .to(
                inputRef.current,
                {
                    opacity: 1,
                    duration: 0.24,
                    ease: 'power2.out',
                },
                0.78
            )
            .to(
                arrowBtnRef.current,
                {
                    opacity: isEmailValid ? 1 : 0,
                    scale: isEmailValid ? 1 : 0.8,
                    x: isEmailValid ? 0 : 14,
                    duration: 0.26,
                    ease: 'back.out(1.8)',
                },
                0.82
            )
            // 4. Error message fades in below in red
            .fromTo(
                errorMsgRef.current,
                { opacity: 0, y: -4 },
                {
                    opacity: 1,
                    y: 0,
                    duration: 0.28,
                    ease: 'power3.out',
                },
                0.82
            );

        activeTimelineRef.current = tl;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (status === 'checking' || status === 'success') return;

        const trimmed = email.trim();
        if (!EMAIL_REGEX.test(trimmed)) {
            setStatus('error');
            setErrorMessage("That email doesn't look right");
            if (inputRef.current) {
                inputRef.current.focus();
                inputRef.current.select();
            }
            return;
        }

        setErrorMessage('');
        setSubmittedEmail(trimmed);
        setStatus('checking');
        playCheckingAnimation();

        const startedAt = performance.now();

        try {
            const response = onSubmitEmail
                ? await onSubmitEmail(trimmed)
                : { ok: true };

            const elapsed = performance.now() - startedAt;
            const remaining = Math.max(0, MIN_CHECKING_MS - elapsed);
            if (remaining > 0) {
                await new Promise((resolve) => setTimeout(resolve, remaining));
            }

            if (!isMountedRef.current) return;

            if (response && response.ok === false) {
                setStatus('error');
                setErrorMessage(response.message || "That email doesn't look right");
                playErrorAnimation();
                return;
            }

            setStatus('success');
            playSuccessAnimation(trimmed);
        } catch (err) {
            const elapsed = performance.now() - startedAt;
            const remaining = Math.max(0, MIN_CHECKING_MS - elapsed);
            if (remaining > 0) {
                await new Promise((resolve) => setTimeout(resolve, remaining));
            }

            if (!isMountedRef.current) return;

            setStatus('error');
            setErrorMessage(err?.message || "That email doesn't look right");
            playErrorAnimation();
        }
    };

    const handleResetToIdle = () => {
        killAnimations();
        setStatus('idle');
        setErrorMessage('');
        setSubmittedEmail('');

        // Restore idle visuals
        gsap.set(morphStageRef.current, { opacity: 0 });
        gsap.set(checkPathRef.current, {
            opacity: 0,
            attr: { d: PATH_BAR },
            stroke: '#111111',
        });
        gsap.set(pillRef.current, {
            opacity: 1,
            scaleX: 1,
            scaleY: 1,
            backgroundColor: '#ffffff',
            borderColor: '#d4d4d8',
        });
        gsap.set(inputRef.current, { opacity: 1 });
        gsap.set([headingIdleRef.current, subtextIdleRef.current], { opacity: 1, y: 0 });
        gsap.set([headingSuccessRef.current, subtextSuccessRef.current, resetBtnRef.current], {
            opacity: 0,
            y: 0,
        });

        requestAnimationFrame(() => {
            if (inputRef.current) {
                inputRef.current.focus();
                inputRef.current.select();
            }
        });
    };

    const handleEmailChange = (event) => {
        setEmail(event.target.value);
        if (status === 'error') {
            setStatus('idle');
            setErrorMessage('');
        }
    };

    // Border color in idle/error
    const pillBorderColor =
        status === 'error'
            ? '#dc2626'
            : isFocused
              ? '#111111'
              : '#d4d4d8';

    return (
        <div className="w-full max-w-[400px] mx-auto bg-white text-neutral-950 rounded-[28px] border border-neutral-200/90 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.08)] px-8 py-10 select-none">
            {/* App Logo & Name */}
            <div className="flex flex-col items-center mb-7">
                <div className="w-11 h-11 rounded-2xl bg-neutral-950 text-white flex items-center justify-center mb-3 shadow-sm">
                    {logo || (
                        <svg
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                        >
                            <rect
                                x="4"
                                y="4"
                                width="16"
                                height="16"
                                rx="4"
                                stroke="currentColor"
                                strokeWidth="2.2"
                            />
                            <circle cx="12" cy="12" r="2.5" fill="currentColor" />
                        </svg>
                    )}
                </div>
                <span className="text-[13px] font-semibold tracking-tight text-neutral-500">
                    {appName}
                </span>
            </div>

            {/* Crossfading Heading & Subtext */}
            <div className="relative text-center mb-7 min-h-[60px]">
                <div ref={headingIdleRef} className="space-y-1.5">
                    <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-neutral-950 leading-tight">
                        Sign in
                    </h1>
                    <p
                        ref={subtextIdleRef}
                        className="text-[14px] text-neutral-500 leading-snug"
                    >
                        Enter your email to continue
                    </p>
                </div>

                <div
                    ref={headingSuccessRef}
                    className="absolute inset-0 flex flex-col items-center justify-center space-y-1.5 opacity-0 pointer-events-none"
                    aria-hidden={status !== 'success'}
                >
                    <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-neutral-950 leading-tight">
                        Check your inbox
                    </h1>
                    <p
                        ref={subtextSuccessRef}
                        className="text-[14px] text-neutral-500 leading-snug max-w-[290px] truncate opacity-0"
                    >
                        We sent a sign-in link to{' '}
                        <span className="font-medium text-neutral-900">{submittedEmail}</span>
                    </p>
                </div>
            </div>

            {/* Form & Morphing Stage */}
            <form
                onSubmit={handleSubmit}
                noValidate
                aria-busy={status === 'checking'}
                className="relative"
            >
                <div className="relative h-[54px] flex items-center justify-center">
                    {/* Real accessible email input inside pill container */}
                    <div
                        ref={pillRef}
                        style={{
                            borderColor: pillBorderColor,
                            transition: 'border-color 180ms ease, box-shadow 180ms ease',
                        }}
                        className={`relative w-full h-[54px] rounded-full border-[1.5px] bg-white flex items-center pl-5 pr-2 ${
                            isFocused && status !== 'error'
                                ? 'shadow-[0_0_0_4px_rgba(17,17,17,0.06)]'
                                : ''
                        } ${status === 'success' ? 'pointer-events-none' : ''}`}
                    >
                        <label htmlFor={inputId} className="sr-only">
                            Email address
                        </label>
                        <input
                            ref={inputRef}
                            id={inputId}
                            name="email"
                            type="email"
                            autoComplete="email"
                            spellCheck={false}
                            enterKeyHint="go"
                            required
                            value={email}
                            onChange={handleEmailChange}
                            onFocus={() => setIsFocused(true)}
                            onBlur={() => setIsFocused(false)}
                            disabled={status === 'checking' || status === 'success'}
                            placeholder="name@example.com"
                            aria-invalid={status === 'error' ? 'true' : 'false'}
                            aria-describedby={
                                status === 'error' && errorMessage ? errorId : undefined
                            }
                            className="w-full bg-transparent text-[15px] text-neutral-950 placeholder:text-neutral-400 focus:outline-none pr-2 disabled:cursor-default"
                        />

                        {/* Submit arrow attached at right end */}
                        <button
                            ref={arrowBtnRef}
                            type="submit"
                            aria-label="Continue with email"
                            tabIndex={isEmailValid && status !== 'checking' && status !== 'success' ? 0 : -1}
                            disabled={!isEmailValid || status === 'checking' || status === 'success'}
                            style={{ opacity: 0, transform: 'translateX(14px) scale(0.8)' }}
                            className={`shrink-0 w-9 h-9 rounded-full bg-neutral-950 text-white flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 ${
                                isEmailValid && status !== 'checking' && status !== 'success'
                                    ? 'cursor-pointer hover:bg-neutral-800 active:scale-95'
                                    : 'pointer-events-none'
                            }`}
                        >
                            <svg
                                width="16"
                                height="16"
                                viewBox="0 0 16 16"
                                fill="none"
                                aria-hidden="true"
                            >
                                <path
                                    d="M3.5 8H12.5M12.5 8L8.5 4M12.5 8L8.5 12"
                                    stroke="currentColor"
                                    strokeWidth="1.75"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </svg>
                        </button>
                    </div>

                    {/* Visual email pour layer (for success sequence) */}
                    <span
                        ref={pourTextRef}
                        aria-hidden="true"
                        className="absolute pointer-events-none text-[14px] font-medium text-neutral-700 whitespace-nowrap opacity-0"
                    >
                        {submittedEmail}
                    </span>

                    {/* 60fps SVG Morphing Stage (checking bar, error seam + "!", green checkmark) */}
                    <div
                        ref={morphStageRef}
                        aria-hidden="true"
                        className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-0"
                    >
                        <svg
                            width="320"
                            height="64"
                            viewBox="0 0 320 64"
                            className="overflow-visible"
                        >
                            {/* Split bar halves for checking wind-up and error seam split */}
                            <line
                                ref={barLeftRef}
                                x1="56"
                                y1="32"
                                x2="160"
                                y2="32"
                                stroke="#111111"
                                strokeWidth="4.5"
                                strokeLinecap="round"
                            />
                            <line
                                ref={barRightRef}
                                x1="160"
                                y1="32"
                                x2="264"
                                y2="32"
                                stroke="#111111"
                                strokeWidth="4.5"
                                strokeLinecap="round"
                            />

                            {/* Morphing bar -> fold -> green checkmark */}
                            <path
                                ref={checkPathRef}
                                d={PATH_BAR}
                                fill="none"
                                stroke="#111111"
                                strokeWidth="4.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                opacity="0"
                            />

                            {/* Red "!" standing up from the center seam */}
                            <g ref={exclamationRef} opacity="0">
                                <line
                                    x1="160"
                                    y1="14"
                                    x2="160"
                                    y2="29"
                                    stroke="#dc2626"
                                    strokeWidth="4"
                                    strokeLinecap="round"
                                />
                                <circle cx="160" cy="36.5" r="2.2" fill="#dc2626" />
                            </g>
                        </svg>
                    </div>
                </div>

                {/* Error message & Success reset action */}
                <div className="relative min-h-[28px] mt-2.5 flex items-center justify-center">
                    <p
                        ref={errorMsgRef}
                        id={errorId}
                        aria-hidden={status !== 'error'}
                        style={{ opacity: 0 }}
                        className={`text-[13px] font-medium text-red-600 text-center ${
                            status === 'error' ? 'pointer-events-auto' : 'pointer-events-none'
                        }`}
                    >
                        {errorMessage}
                    </p>

                    <button
                        ref={resetBtnRef}
                        type="button"
                        onClick={handleResetToIdle}
                        tabIndex={status === 'success' ? 0 : -1}
                        aria-hidden={status !== 'success'}
                        style={{ opacity: 0 }}
                        className={`absolute text-[13px] font-medium text-neutral-500 hover:text-neutral-950 transition-colors focus:outline-none focus-visible:underline ${
                            status === 'success' ? 'pointer-events-auto' : 'pointer-events-none'
                        }`}
                    >
                        Use a different email
                    </button>
                </div>

                {/* Screen reader polite status announcements */}
                <div className="sr-only" aria-live="polite">
                    {status === 'checking' && 'Checking email address.'}
                    {status === 'success' && `Check your inbox. We sent a sign-in link to ${submittedEmail}.`}
                    {status === 'error' && errorMessage}
                </div>
            </form>

            {/* Divider & Plain Secondary Google Button */}
            {status !== 'success' && (
                <>
                    <div className="relative my-6 flex items-center">
                        <div className="flex-grow border-t border-neutral-200" />
                        <span className="mx-3 text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                            or
                        </span>
                        <div className="flex-grow border-t border-neutral-200" />
                    </div>

                    <button
                        type="button"
                        onClick={onGoogleSignIn}
                        disabled={status === 'checking'}
                        className="w-full h-[46px] rounded-full border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-900 text-[14px] font-medium flex items-center justify-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 disabled:opacity-50"
                    >
                        <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
                            <path
                                fill="#111111"
                                d="M21.8 12.23c0-.7-.06-1.38-.18-2.03H12v3.84h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.45Z"
                            />
                            <path
                                fill="#525252"
                                d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.97-3.46.97-2.66 0-4.91-1.8-5.72-4.21H2.87v2.64A10 10 0 0 0 12 22Z"
                            />
                            <path
                                fill="#737373"
                                d="M6.28 13.73A6.01 6.01 0 0 1 5.96 12c0-.6.11-1.18.32-1.73V7.63H2.87a10 10 0 0 0 0 8.74l3.41-2.64Z"
                            />
                            <path
                                fill="#262626"
                                d="M12 6.06c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.99 14.76 2 12 2a10 10 0 0 0-9.13 5.63l3.41 2.64c.81-2.41 3.06-4.21 5.72-4.21Z"
                            />
                        </svg>
                        Continue with Google
                    </button>
                </>
            )}
        </div>
    );
}
