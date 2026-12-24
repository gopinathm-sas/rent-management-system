import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth, UserRole } from './contexts/AuthContext';
import { DataProvider } from './contexts/DataContext';
import { UIProvider } from './contexts/UIContext';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import RoomDetails from './pages/RoomDetails';
import RentDetails from './pages/RentDetails';

// Placeholder Pages
import WaterBill from './pages/WaterBill';
import Expenses from './pages/Expenses';
import Admin from './pages/Admin';
import TenantUpload from './pages/TenantUpload';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';
import Diary from './pages/Diary';
import Vault from './pages/Vault';

import BiometricLock from './components/BiometricLock';
import AccessDenied from './components/AccessDenied';
import Login from './pages/Login';

const ROLE_RANK: Record<UserRole, number> = {
    viewer: 1,
    staff: 2,
    admin: 3,
};

// Protected Route Wrapper (Authentication + Allowlist Authorization)
function ProtectedRoute({ children, requireRole = 'viewer' }: { children: React.ReactNode; requireRole?: UserRole }) {
    const { currentUser, loading, authzLoading, isAuthorized, role } = useAuth();

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-white flex-col gap-4">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
                <p className="text-slate-500 font-medium">Authenticating...</p>
            </div>
        );
    }

    if (!currentUser) return <Navigate to="/login" replace />;

    if (authzLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-white flex-col gap-4">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
                <p className="text-slate-500 font-medium">Verifying access...</p>
            </div>
        );
    }

    if (!isAuthorized || !role) {
        return <AccessDenied />;
    }

    if (ROLE_RANK[role] < ROLE_RANK[requireRole]) {
        return <AccessDenied variant="insufficient-role" />;
    }

    return <>{children}</>;
}

// Component to handle global app locking (never shown to unauthorized users)
function GlobalLock() {
    const { isAppLocked, currentUser, isAuthorized, authzLoading } = useAuth();

    // Only lock if user is logged in and authorized
    if (currentUser && isAuthorized && !authzLoading && isAppLocked) {
        return <BiometricLock />; // onUnlock handled internally via context
    }
    return null;
}

function App() {
    return (
        <AuthProvider>
            <UIProvider>
                <DataProvider>
                    <GlobalLock />
                    <Router>
                        <Routes>
                            <Route path="/login" element={<Login />} />
                            <Route path="/upload/:token" element={<TenantUpload />} />
                            <Route path="/" element={
                                <ProtectedRoute>
                                    <Layout><Dashboard /></Layout>
                                </ProtectedRoute>
                            } />
                            <Route path="/rooms" element={
                                <ProtectedRoute>
                                    <Layout><RoomDetails /></Layout>
                                </ProtectedRoute>
                            } />
                            <Route path="/rent" element={
                                <ProtectedRoute>
                                    <Layout><RentDetails /></Layout>
                                </ProtectedRoute>
                            } />
                            <Route path="/water" element={
                                <ProtectedRoute>
                                    <Layout><WaterBill /></Layout>
                                </ProtectedRoute>
                            } />
                            <Route path="/expenses" element={
                                <ProtectedRoute>
                                    <Layout><Expenses /></Layout>
                                </ProtectedRoute>
                            } />
                            <Route path="/diary" element={
                                <ProtectedRoute>
                                    <Layout><Diary /></Layout>
                                </ProtectedRoute>
                            } />
                            <Route path="/vault" element={
                                <ProtectedRoute>
                                    <Layout><Vault /></Layout>
                                </ProtectedRoute>
                            } />
                            <Route path="/analytics" element={
                                <ProtectedRoute>
                                    <Layout><Analytics /></Layout>
                                </ProtectedRoute>
                            } />
                            <Route path="/admin" element={
                                <ProtectedRoute requireRole="admin">
                                    <Layout><Admin /></Layout>
                                </ProtectedRoute>
                            } />
                            <Route path="/admin/migrate" element={<Navigate to="/settings?tab=migration" replace />} />
                            <Route path="/settings" element={
                                <ProtectedRoute requireRole="admin">
                                    <Layout><Settings /></Layout>
                                </ProtectedRoute>
                            } />
                        </Routes>
                    </Router>
                </DataProvider>
            </UIProvider>
        </AuthProvider>
    );
}

export default App;
