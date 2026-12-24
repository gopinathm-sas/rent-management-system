import { useState } from 'react';
import { ShieldAlert, LogOut, Building, AlertTriangle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface AccessDeniedProps {
    variant?: 'not-registered' | 'insufficient-role';
}

export default function AccessDenied({ variant = 'not-registered' }: AccessDeniedProps) {
    const { currentUser, authzError, logout } = useAuth();
    const [signingOut, setSigningOut] = useState(false);

    const handleSignOut = async () => {
        setSigningOut(true);
        try {
            await logout();
        } catch (err) {
            console.error('Sign out failed:', err);
            setSigningOut(false);
        }
    };

    const isRoleBlock = variant === 'insufficient-role';

    return (
        <div className="min-h-screen flex flex-col md:flex-row bg-white">
            {/* Left Panel - Emerald Branding (matches Login.tsx) */}
            <div className="w-full md:w-1/2 bg-gradient-to-br from-emerald-50 via-emerald-50 to-emerald-100 p-8 md:p-12 lg:p-20 flex flex-col justify-between relative overflow-hidden">
                <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-200/40 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-72 h-72 bg-emerald-300/25 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none" />

                <div className="relative z-10">
                    <div className="flex items-center gap-3 text-emerald-800 mb-8 md:mb-12">
                        <div className="p-2.5 bg-white/85 rounded-xl backdrop-blur-sm shadow-sm ring-1 ring-black/5">
                            <Building size={24} className="text-emerald-700" />
                        </div>
                        <span className="font-bold tracking-tight text-lg">Munirathnam Illam</span>
                    </div>

                    <div className="space-y-4 md:space-y-6 max-w-lg">
                        <h1 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tight leading-[1.15]">
                            Property Management System
                        </h1>
                        <p className="text-base md:text-lg text-slate-600 font-medium leading-relaxed">
                            Access is restricted to registered property owners and authorized staff members.
                        </p>
                    </div>
                </div>

                <div className="relative z-10 mt-8 md:mt-12 text-xs md:text-sm font-medium text-emerald-800/60">
                    &copy; {new Date().getFullYear()} Munirathnam Illam. All rights reserved.
                </div>
            </div>

            {/* Right Panel - Denial Card */}
            <div className="w-full md:w-1/2 p-6 md:p-12 flex items-center justify-center bg-white relative">
                <div className="w-full max-w-md space-y-6">
                    <div className="text-center space-y-3">
                        <div className="inline-flex p-3.5 bg-rose-50 rounded-2xl ring-1 ring-rose-200/80 shadow-sm">
                            <ShieldAlert className="w-8 h-8 text-rose-600" />
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                            {isRoleBlock ? 'Admin Access Required' : 'Access Denied'}
                        </h2>
                        <p className="text-sm text-slate-600 leading-relaxed">
                            {isRoleBlock
                                ? 'Your account does not have administrator permissions for this section.'
                                : 'This Google account is not registered for Munirathnam Illam Rental Manager.'}
                        </p>
                    </div>

                    {currentUser?.email && (
                        <div className="p-4 bg-stone-50 border border-stone-200 rounded-2xl text-center space-y-1">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Signed in as
                            </p>
                            <p className="text-sm font-semibold text-slate-900 break-all">
                                {currentUser.email}
                            </p>
                        </div>
                    )}

                    {authzError && (
                        <div
                            role="alert"
                            className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-2.5 text-amber-900 text-xs"
                        >
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <span>
                                Could not verify account permissions ({authzError.message}). Access is denied by default.
                            </span>
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={handleSignOut}
                        disabled={signingOut}
                        className="w-full flex items-center justify-center gap-2.5 px-6 py-4 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm rounded-2xl transition-colors active:scale-[0.98] disabled:opacity-50"
                    >
                        <LogOut className="w-4 h-4" />
                        <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
                    </button>

                    <p className="text-center text-xs text-slate-500 leading-relaxed">
                        Please contact the property owner if you believe this account should have access.
                    </p>
                </div>
            </div>
        </div>
    );
}
