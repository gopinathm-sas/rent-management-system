import React, { useEffect, useState } from 'react';
import EmailLogin from '../components/EmailLogin';

/**
 * Replace this mock async function with your real API call (e.g. Firebase sendSignInLinkToEmail
 * or a POST /api/auth/magic-link endpoint).
 *
 * Contract expected by <EmailLogin onSubmitEmail={...} />:
 * - Return `{ ok: true }` (or resolve with void) on success.
 * - Return `{ ok: false, message: '...' }` or throw an Error on failure.
 */
async function mockSendMagicLink(email, { mode, latencyMs }) {
    await new Promise((resolve) => setTimeout(resolve, latencyMs));

    const lower = email.toLowerCase();

    if (mode === 'error-invalid') {
        return { ok: false, message: "That email doesn't look right" };
    }
    if (mode === 'error-network') {
        throw new Error('Request failed — please try again');
    }
    if (mode === 'auto') {
        if (lower.startsWith('unknown@') || lower.startsWith('invalid@')) {
            return { ok: false, message: "That email doesn't look right" };
        }
        if (lower.startsWith('fail@') || lower.startsWith('error@')) {
            throw new Error('Unable to send sign-in link right now');
        }
    }

    return { ok: true };
}

export default function EmailLoginDemo() {
    const [mode, setMode] = useState('auto'); // 'auto' | 'success' | 'error-invalid' | 'error-network'
    const [latencyMs, setLatencyMs] = useState(400);
    const [presetEmail, setPresetEmail] = useState('');
    const [resetKey, setResetKey] = useState(0);
    const [logs, setLogs] = useState([]);
    const [osReducedMotion, setOsReducedMotion] = useState(false);
    const [forceFullMotion, setForceFullMotion] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return;
        const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
        setOsReducedMotion(mql.matches);
        const onChange = (e) => setOsReducedMotion(e.matches);
        mql.addEventListener('change', onChange);
        return () => mql.removeEventListener('change', onChange);
    }, []);

    const appendLog = (entry) => {
        const time = new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        });
        setLogs((prev) => [{ id: Date.now() + Math.random(), time, ...entry }, ...prev].slice(0, 6));
    };

    const handleSubmitEmail = async (email) => {
        appendLog({ type: 'info', text: `POST /auth/email-link → ${email} (${latencyMs}ms mock)` });
        try {
            const res = await mockSendMagicLink(email, { mode, latencyMs });
            if (res?.ok === false) {
                appendLog({ type: 'error', text: `422 Rejected: "${res.message}"` });
            } else {
                appendLog({ type: 'success', text: `200 OK: Magic link dispatched to ${email}` });
            }
            return res;
        } catch (err) {
            appendLog({ type: 'error', text: `500 Error: "${err.message}"` });
            throw err;
        }
    };

    const handleGoogleSignIn = () => {
        appendLog({ type: 'info', text: 'Clicked secondary "Continue with Google" button' });
    };

    const applyPreset = (emailValue, nextMode) => {
        setPresetEmail(emailValue);
        if (nextMode) setMode(nextMode);
        setResetKey((k) => k + 1);
    };

    return (
        <div className="min-h-screen bg-[#f5f5f7] text-neutral-900 flex items-center justify-center px-4 py-8">
            <div className="w-full max-w-[840px] flex flex-col md:flex-row items-center md:items-start justify-center gap-8">
                {/* Main EmailLogin Component */}
                <div className="w-full max-w-[400px] shrink-0">
                    <EmailLogin
                        key={resetKey}
                        appName="Studio"
                        initialEmail={presetEmail}
                        forceFullMotion={forceFullMotion}
                        onSubmitEmail={handleSubmitEmail}
                        onGoogleSignIn={handleGoogleSignIn}
                    />
                </div>

                {/* Interactive Test Harness (side-by-side on desktop so card stays in view) */}
                <div className="w-full max-w-[400px] rounded-2xl bg-white/85 backdrop-blur border border-neutral-200/80 p-5 text-[13px] space-y-4 shadow-sm">
                    <div className="flex items-center justify-between">
                        <span className="font-semibold text-neutral-900 tracking-tight">
                            Demo Test Controls
                        </span>
                        <span className="text-[11px] font-mono text-neutral-400">
                            min checking: 900ms
                        </span>
                    </div>

                    {osReducedMotion && (
                        <div className="rounded-xl bg-neutral-100 border border-neutral-200 px-3 py-2 text-[12px] text-neutral-700 flex items-center justify-between gap-2">
                            <span>OS Reduce Motion is ON (crossfade mode)</span>
                            <button
                                type="button"
                                onClick={() => setForceFullMotion((v) => !v)}
                                className="shrink-0 px-2.5 py-1 rounded-lg bg-neutral-950 text-white text-[11px] font-medium"
                            >
                                {forceFullMotion ? 'Using Full Morph' : 'Preview Morph'}
                            </button>
                        </div>
                    )}

                    {/* Outcome Mode */}
                    <div className="space-y-1.5">
                        <label className="block text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                            Mock API Outcome
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                            {[
                                { id: 'auto', label: 'Auto (by email)' },
                                { id: 'success', label: 'Force Success' },
                                { id: 'error-invalid', label: 'Force Invalid' },
                                { id: 'error-network', label: 'Force Failed' },
                            ].map((opt) => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setMode(opt.id)}
                                    className={`px-3 py-1.5 rounded-lg border text-left font-medium transition-colors ${
                                        mode === opt.id
                                            ? 'bg-neutral-950 text-white border-neutral-950'
                                            : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Simulated Latency */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <label
                                htmlFor="demo-latency"
                                className="text-[11px] font-medium uppercase tracking-wider text-neutral-500"
                            >
                                Mock API Latency
                            </label>
                            <span className="font-mono text-[12px] text-neutral-700">
                                {latencyMs}ms
                            </span>
                        </div>
                        <input
                            id="demo-latency"
                            type="range"
                            min={100}
                            max={2200}
                            step={100}
                            value={latencyMs}
                            onChange={(e) => setLatencyMs(Number(e.target.value))}
                            className="w-full accent-neutral-950"
                        />
                    </div>

                    {/* Quick-fill Presets */}
                    <div className="space-y-1.5">
                        <span className="block text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                            Quick Fill (then click →)
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                            <button
                                type="button"
                                onClick={() => applyPreset('alex@icloud.com', 'success')}
                                className="px-2.5 py-1 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-[12px] font-medium"
                            >
                                alex@icloud.com (success)
                            </button>
                            <button
                                type="button"
                                onClick={() => applyPreset('unknown@example.com', 'error-invalid')}
                                className="px-2.5 py-1 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-[12px] font-medium"
                            >
                                unknown@example.com (error)
                            </button>
                        </div>
                    </div>

                    {/* Event Log */}
                    {logs.length > 0 && (
                        <div className="pt-2 border-t border-neutral-200/80 space-y-1">
                            <span className="block text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                                API Log
                            </span>
                            <ul className="space-y-1 font-mono text-[11px]">
                                {logs.map((entry) => (
                                    <li
                                        key={entry.id}
                                        className={
                                            entry.type === 'success'
                                                ? 'text-green-700'
                                                : entry.type === 'error'
                                                  ? 'text-red-600'
                                                  : 'text-neutral-600'
                                        }
                                    >
                                        <span className="text-neutral-400 mr-1.5">{entry.time}</span>
                                        {entry.text}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
