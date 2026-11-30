import React, { useState, useEffect } from 'react';
import { useData } from '../contexts/DataContext';
import { useUI } from '../contexts/UIContext';
import { useSearchParams } from 'react-router-dom';
import {
    Settings as SettingsIcon,
    CreditCard,
    QrCode,
    Save,
    Building2,
    MessageSquare,
    Droplets,
    RotateCcw,
    Smartphone,
    Database,
    Edit3
} from 'lucide-react';
import { DEFAULT_APP_SETTINGS, DEFAULT_WATER_BILL_TEMPLATE, DEFAULT_RENT_REMINDER_TEMPLATE } from '../lib/constants';
import { buildUpiFooter, renderWhatsAppTemplate } from '../lib/utils';
import { AppSettings } from '../types';
import AdminMigration from './AdminMigration';

export default function Settings() {
    const { settings, updateSettings, loading } = useData();
    const { showToast } = useUI();
    const [searchParams] = useSearchParams();
    const tabParam = searchParams.get('tab');

    const [formData, setFormData] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
    const [saving, setSaving] = useState(false);
    const [activeTab, setActiveTab] = useState<'payment' | 'templates' | 'billing' | 'property' | 'migration'>(
        tabParam === 'migration' ? 'migration' : tabParam === 'templates' ? 'templates' : 'payment'
    );
    const [previewType, setPreviewType] = useState<'water' | 'rent'>('water');

    useEffect(() => {
        if (settings) {
            setFormData({ ...DEFAULT_APP_SETTINGS, ...settings });
        }
    }, [settings]);

    const handleChange = (field: keyof AppSettings, value: any) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setSaving(true);
            await updateSettings(formData);
            showToast('Settings saved successfully!', 'success');
        } catch (err: any) {
            console.error('Failed to save settings:', err);
            showToast(`Error saving settings: ${err.message || 'Unknown error'}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleReset = () => {
        if (settings) {
            setFormData({ ...DEFAULT_APP_SETTINGS, ...settings });
            showToast('Form reset to saved settings', 'info');
        }
    };

    // Live Message Previews
    const sampleTenant = 'John Doe';
    const sampleMonth = 'Aug 2026';
    const sampleUnits = 1200;
    const sampleRent = 8500;
    const sampleGarbage = formData.defaultServiceCharge || 60;
    const sampleWater = Math.round(sampleUnits * (formData.defaultWaterRate || 0.25));
    const sampleTotal = sampleRent + sampleGarbage + sampleWater;

    const upiFooter = buildUpiFooter(formData);

    const commonPreviewVars = {
        tenantName: sampleTenant,
        month: sampleMonth,
        liters: sampleUnits.toLocaleString('en-IN'),
        rent: `₹${sampleRent.toLocaleString('en-IN')}`,
        garbage: `₹${sampleGarbage.toLocaleString('en-IN')}`,
        water: `₹${sampleWater.toLocaleString('en-IN')}`,
        total: `₹${sampleTotal.toLocaleString('en-IN')}`,
        upiSection: upiFooter,
        upiId: formData.upiId || '',
        payeeName: formData.payeeName || '',
        upiPhone: formData.upiPhone || '',
        paymentNote: formData.paymentNote || ''
    };

    const sampleWaterBillMessage = renderWhatsAppTemplate(
        formData.whatsappWaterBillTemplate,
        DEFAULT_WATER_BILL_TEMPLATE,
        commonPreviewVars
    );

    const sampleRentReminderMessage = renderWhatsAppTemplate(
        formData.whatsappRentReminderTemplate,
        DEFAULT_RENT_REMINDER_TEMPLATE,
        commonPreviewVars
    );

    const appendPlaceholder = (field: 'whatsappWaterBillTemplate' | 'whatsappRentReminderTemplate', placeholder: string) => {
        const current = formData[field] ?? (field === 'whatsappWaterBillTemplate' ? DEFAULT_WATER_BILL_TEMPLATE : DEFAULT_RENT_REMINDER_TEMPLATE);
        handleChange(field, `${current}${placeholder}`);
    };

    if (loading) {
        return <div className="p-12 text-center text-slate-400">Loading settings...</div>;
    }

    return (
        <div className="space-y-8 max-w-6xl mx-auto pb-16 animate-in fade-in duration-300">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-6 md:p-8 rounded-3xl text-white shadow-xl border border-slate-800">
                <div>
                    <div className="flex items-center gap-2 text-emerald-400 text-xs font-extrabold uppercase tracking-widest mb-1.5">
                        <SettingsIcon size={14} /> Global Configuration
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">Application Settings</h1>
                    <p className="text-xs sm:text-sm text-slate-400 mt-1">
                        Configure payment UPI details, default billing rates, and notification templates for the entire app
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={handleReset}
                        className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-2xl transition border border-white/10 flex items-center gap-1.5"
                    >
                        <RotateCcw size={14} /> Reset
                    </button>
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={saving}
                        className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-2xl transition shadow-lg shadow-emerald-500/20 flex items-center gap-2 disabled:opacity-50"
                    >
                        {saving ? (
                            <div className="animate-spin rounded-full h-4 w-4 border-2 border-slate-950 border-t-transparent" />
                        ) : (
                            <Save size={16} />
                        )}
                        <span>{saving ? 'Saving...' : 'Save Settings'}</span>
                    </button>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
                <button
                    onClick={() => setActiveTab('payment')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl font-bold text-xs transition-all ${
                        activeTab === 'payment'
                            ? 'bg-emerald-100 text-emerald-950 shadow-sm ring-1 ring-emerald-300'
                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                >
                    <QrCode size={16} />
                    <span>Payment & UPI Details</span>
                </button>
                <button
                    onClick={() => setActiveTab('templates')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl font-bold text-xs transition-all ${
                        activeTab === 'templates'
                            ? 'bg-emerald-100 text-emerald-950 shadow-sm ring-1 ring-emerald-300'
                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                >
                    <MessageSquare size={16} />
                    <span>WhatsApp Templates</span>
                </button>
                <button
                    onClick={() => setActiveTab('billing')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl font-bold text-xs transition-all ${
                        activeTab === 'billing'
                            ? 'bg-emerald-100 text-emerald-950 shadow-sm ring-1 ring-emerald-300'
                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                >
                    <Droplets size={16} />
                    <span>Billing & Utility Defaults</span>
                </button>
                <button
                    onClick={() => setActiveTab('property')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl font-bold text-xs transition-all ${
                        activeTab === 'property'
                            ? 'bg-emerald-100 text-emerald-950 shadow-sm ring-1 ring-emerald-300'
                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                >
                    <Building2 size={16} />
                    <span>Property Profile</span>
                </button>
                <button
                    onClick={() => setActiveTab('migration')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl font-bold text-xs transition-all ${
                        activeTab === 'migration'
                            ? 'bg-emerald-100 text-emerald-950 shadow-sm ring-1 ring-emerald-300'
                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                >
                    <Database size={16} />
                    <span>Data Tools & Migration</span>
                </button>
            </div>

            {/* Content Form & Live Preview Grid */}
            {activeTab === 'migration' ? (
                <div className="w-full">
                    <AdminMigration />
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Form Fields Column (7 cols) */}
                <div className="lg:col-span-7 space-y-6">
                    <form onSubmit={handleSave} className="space-y-6">
                        {/* TAB 1: PAYMENT & UPI DETAILS */}
                        {activeTab === 'payment' && (
                            <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-200/80 shadow-sm space-y-5">
                                <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                                    <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl">
                                        <QrCode size={22} />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-extrabold text-slate-900">UPI Payment Information</h3>
                                        <p className="text-xs text-slate-400">These details are automatically attached to all WhatsApp bills & payment reminders</p>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    {/* UPI ID */}
                                    <div className="space-y-1.5">
                                        <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                                            UPI ID / VPA <span className="text-emerald-600">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.upiId || ''}
                                            onChange={(e) => handleChange('upiId', e.target.value)}
                                            placeholder="e.g. 9876543210@paytm or munirathnam@upi"
                                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition"
                                        />
                                        <p className="text-[11px] text-slate-400">Tenants can directly copy or pay to this UPI address</p>
                                    </div>

                                    {/* Payee Name */}
                                    <div className="space-y-1.5">
                                        <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                                            Payee / Account Name
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.payeeName || ''}
                                            onChange={(e) => handleChange('payeeName', e.target.value)}
                                            placeholder="e.g. Munirathnam Illam / Owner Name"
                                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition"
                                        />
                                    </div>

                                    {/* UPI Phone Number */}
                                    <div className="space-y-1.5">
                                        <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                                            GPay / PhonePe / Paytm Mobile Number
                                        </label>
                                        <div className="relative">
                                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">+91</span>
                                            <input
                                                type="tel"
                                                value={formData.upiPhone || ''}
                                                onChange={(e) => handleChange('upiPhone', e.target.value.replace(/[^0-9]/g, ''))}
                                                placeholder="9876543210"
                                                maxLength={10}
                                                className="w-full pl-14 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition font-mono"
                                            />
                                        </div>
                                    </div>

                                    {/* Payment Instructions / Note */}
                                    <div className="space-y-1.5">
                                        <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                                            Payment Note / Instruction
                                        </label>
                                        <textarea
                                            rows={2}
                                            value={formData.paymentNote || ''}
                                            onChange={(e) => handleChange('paymentNote', e.target.value)}
                                            placeholder="e.g. Please share the payment screenshot once transferred."
                                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-medium text-sm text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition"
                                        />
                                    </div>
                                </div>

                                {/* Bank Account Section (Optional Fallback) */}
                                <div className="pt-4 border-t border-slate-100 space-y-4">
                                    <div className="flex items-center gap-2">
                                        <CreditCard size={18} className="text-slate-400" />
                                        <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Bank Transfer Details (Optional Fallback)</h4>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1">
                                            <label className="block text-[11px] font-bold text-slate-500">Bank Name</label>
                                            <input
                                                type="text"
                                                value={formData.bankName || ''}
                                                onChange={(e) => handleChange('bankName', e.target.value)}
                                                placeholder="e.g. HDFC Bank"
                                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-800 focus:bg-white focus:border-emerald-500 outline-none transition"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="block text-[11px] font-bold text-slate-500">Account Holder</label>
                                            <input
                                                type="text"
                                                value={formData.bankAccountHolder || ''}
                                                onChange={(e) => handleChange('bankAccountHolder', e.target.value)}
                                                placeholder="e.g. Munirathnam M"
                                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-800 focus:bg-white focus:border-emerald-500 outline-none transition"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="block text-[11px] font-bold text-slate-500">Account Number</label>
                                            <input
                                                type="text"
                                                value={formData.bankAccountNumber || ''}
                                                onChange={(e) => handleChange('bankAccountNumber', e.target.value)}
                                                placeholder="e.g. 50100012345678"
                                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-800 focus:bg-white focus:border-emerald-500 outline-none transition font-mono"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="block text-[11px] font-bold text-slate-500">IFSC Code</label>
                                            <input
                                                type="text"
                                                value={formData.bankIfsc || ''}
                                                onChange={(e) => handleChange('bankIfsc', e.target.value.toUpperCase())}
                                                placeholder="e.g. HDFC0001234"
                                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-xs text-slate-800 focus:bg-white focus:border-emerald-500 outline-none transition font-mono uppercase"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* TAB 2: WHATSAPP MESSAGE TEMPLATES */}
                        {activeTab === 'templates' && (
                            <div className="space-y-6">
                                {/* Water Bill Template Card */}
                                <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
                                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                                        <div className="flex items-center gap-3">
                                            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl">
                                                <MessageSquare size={22} />
                                            </div>
                                            <div>
                                                <h3 className="text-base font-extrabold text-slate-900">Water Bill Message Template</h3>
                                                <p className="text-xs text-slate-400">Used when sending monthly Water + Rent bills from the Water Bill page</p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                handleChange('whatsappWaterBillTemplate', DEFAULT_WATER_BILL_TEMPLATE);
                                                setPreviewType('water');
                                                showToast('Water bill template reset to default', 'info');
                                            }}
                                            className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition flex items-center gap-1.5 shrink-0"
                                        >
                                            <RotateCcw size={13} /> Reset Default
                                        </button>
                                    </div>

                                    <div className="space-y-2">
                                        <textarea
                                            rows={11}
                                            value={formData.whatsappWaterBillTemplate ?? DEFAULT_WATER_BILL_TEMPLATE}
                                            onFocus={() => setPreviewType('water')}
                                            onChange={(e) => {
                                                setPreviewType('water');
                                                handleChange('whatsappWaterBillTemplate', e.target.value);
                                            }}
                                            placeholder={DEFAULT_WATER_BILL_TEMPLATE}
                                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-mono text-xs sm:text-sm text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition leading-relaxed"
                                        />
                                        <div className="space-y-1.5 pt-1">
                                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                                                Click to insert placeholder:
                                            </span>
                                            <div className="flex flex-wrap gap-1.5">
                                                {['{{tenantName}}', '{{month}}', '{{liters}}', '{{rent}}', '{{garbage}}', '{{water}}', '{{total}}', '{{upiSection}}', '{{upiId}}', '{{payeeName}}', '{{upiPhone}}', '{{paymentNote}}'].map((tag) => (
                                                    <button
                                                        key={tag}
                                                        type="button"
                                                        onClick={() => {
                                                            setPreviewType('water');
                                                            appendPlaceholder('whatsappWaterBillTemplate', tag);
                                                        }}
                                                        className="px-2 py-1 text-[11px] font-mono font-bold bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 hover:border-emerald-300 rounded-lg transition"
                                                    >
                                                        {tag}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Pending Rent Reminder Template Card */}
                                <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
                                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                                        <div className="flex items-center gap-3">
                                            <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl">
                                                <MessageSquare size={22} />
                                            </div>
                                            <div>
                                                <h3 className="text-base font-extrabold text-slate-900">Pending Rent Reminder Template</h3>
                                                <p className="text-xs text-slate-400">Used when sending pending rent reminders from the Dashboard</p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                handleChange('whatsappRentReminderTemplate', DEFAULT_RENT_REMINDER_TEMPLATE);
                                                setPreviewType('rent');
                                                showToast('Rent reminder template reset to default', 'info');
                                            }}
                                            className="px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition flex items-center gap-1.5 shrink-0"
                                        >
                                            <RotateCcw size={13} /> Reset Default
                                        </button>
                                    </div>

                                    <div className="space-y-2">
                                        <textarea
                                            rows={10}
                                            value={formData.whatsappRentReminderTemplate ?? DEFAULT_RENT_REMINDER_TEMPLATE}
                                            onFocus={() => setPreviewType('rent')}
                                            onChange={(e) => {
                                                setPreviewType('rent');
                                                handleChange('whatsappRentReminderTemplate', e.target.value);
                                            }}
                                            placeholder={DEFAULT_RENT_REMINDER_TEMPLATE}
                                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-mono text-xs sm:text-sm text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition leading-relaxed"
                                        />
                                        <div className="space-y-1.5 pt-1">
                                            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                                                Click to insert placeholder:
                                            </span>
                                            <div className="flex flex-wrap gap-1.5">
                                                {['{{tenantName}}', '{{month}}', '{{rent}}', '{{water}}', '{{garbage}}', '{{total}}', '{{upiSection}}', '{{upiId}}', '{{payeeName}}', '{{upiPhone}}', '{{paymentNote}}'].map((tag) => (
                                                    <button
                                                        key={tag}
                                                        type="button"
                                                        onClick={() => {
                                                            setPreviewType('rent');
                                                            appendPlaceholder('whatsappRentReminderTemplate', tag);
                                                        }}
                                                        className="px-2 py-1 text-[11px] font-mono font-bold bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-800 border border-slate-200 hover:border-amber-300 rounded-lg transition"
                                                    >
                                                        {tag}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* TAB 2: BILLING & UTILITY DEFAULTS */}
                        {activeTab === 'billing' && (
                            <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-200/80 shadow-sm space-y-5">
                                <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                                    <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
                                        <Droplets size={22} />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-extrabold text-slate-900">Billing & Utility Defaults</h3>
                                        <p className="text-xs text-slate-400">Default rates applied across all room billing calculations</p>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    {/* Water Rate Rules Overview */}
                                    <div className="p-4 bg-blue-50/70 border border-blue-100 rounded-2xl space-y-2">
                                        <div className="flex items-center gap-2 text-xs font-black text-blue-900 uppercase tracking-wider">
                                            <Droplets size={14} className="text-blue-600" /> Room Water Rate Policy
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                                            <div className="bg-white p-3 rounded-xl border border-blue-100">
                                                <span className="text-slate-500 font-bold block text-[11px]">Standard Rooms (G01 - 303)</span>
                                                <span className="text-sm font-black text-slate-900 font-mono">₹0.25 / Liter</span>
                                                <span className="text-[10px] text-slate-400 block mt-0.5">(₹250 per 1,000 Liters)</span>
                                            </div>
                                            <div className="bg-white p-3 rounded-xl border border-emerald-200 bg-emerald-50/30">
                                                <span className="text-emerald-800 font-bold block text-[11px]">Discounted 4th Floor (11, 12)</span>
                                                <span className="text-sm font-black text-emerald-700 font-mono">₹0.20 / Liter</span>
                                                <span className="text-[10px] text-emerald-600/80 block mt-0.5">(₹200 per 1,000 Liters)</span>
                                            </div>
                                        </div>
                                        <p className="text-[11px] text-slate-500 pt-1">
                                            Custom rates can also be set individually for any tenant in their Room Details modal.
                                        </p>
                                    </div>

                                    {/* Default Garbage / Service Charge */}
                                    <div className="space-y-1.5">
                                        <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                                            Default Monthly Garbage / Service Charge (₹)
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={formData.defaultServiceCharge ?? 60}
                                            onChange={(e) => handleChange('defaultServiceCharge', parseInt(e.target.value, 10) || 0)}
                                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm text-slate-800 focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition font-mono"
                                        />
                                        <p className="text-[11px] text-slate-400">Default service charge added to monthly rent totals</p>
                                    </div>

                                    {/* Annual Rent Revision % */}
                                    <div className="space-y-1.5">
                                        <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                                            Standard Annual Rent Revision Percentage (%)
                                        </label>
                                        <input
                                            type="number"
                                            min="1"
                                            max="100"
                                            value={formData.rentRevisionPct ?? 10}
                                            onChange={(e) => handleChange('rentRevisionPct', parseInt(e.target.value, 10) || 10)}
                                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm text-slate-800 focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition font-mono"
                                        />
                                        <p className="text-[11px] text-slate-400">Standard escalation percentage for 1-year tenancy milestone</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* TAB 3: PROPERTY PROFILE */}
                        {activeTab === 'property' && (
                            <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-200/80 shadow-sm space-y-5">
                                <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                                    <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
                                        <Building2 size={22} />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-extrabold text-slate-900">Property Information</h3>
                                        <p className="text-xs text-slate-400">Primary contact and building details</p>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    {/* Property Name */}
                                    <div className="space-y-1.5">
                                        <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                                            Property / Building Name
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.propertyName || ''}
                                            onChange={(e) => handleChange('propertyName', e.target.value)}
                                            placeholder="e.g. Munirathnam Illam"
                                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm text-slate-800 focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition"
                                        />
                                    </div>

                                    {/* Owner Phone */}
                                    <div className="space-y-1.5">
                                        <label className="block text-xs font-black text-slate-700 uppercase tracking-wider">
                                            Owner Contact Phone
                                        </label>
                                        <input
                                            type="tel"
                                            value={formData.ownerPhone || ''}
                                            onChange={(e) => handleChange('ownerPhone', e.target.value)}
                                            placeholder="e.g. 9876543210"
                                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm text-slate-800 focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition font-mono"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Submit Button */}
                        <div className="flex items-center justify-end gap-3 pt-2">
                            <button
                                type="submit"
                                disabled={saving}
                                className="w-full sm:w-auto px-8 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm rounded-2xl transition shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {saving ? (
                                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-slate-950 border-t-transparent" />
                                ) : (
                                    <Save size={18} />
                                )}
                                <span>{saving ? 'Saving Changes...' : 'Save All Settings'}</span>
                            </button>
                        </div>
                    </form>
                </div>

                {/* Live Message Simulator Preview (5 cols) */}
                <div className="lg:col-span-5 space-y-6">
                    <div className="bg-slate-900 p-6 sm:p-7 rounded-3xl text-white shadow-xl border border-slate-800 space-y-5 sticky top-6">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                            <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                                <Smartphone size={16} /> Live WhatsApp Preview
                            </div>
                            <div className="flex items-center gap-2">
                                {activeTab !== 'templates' && (
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('templates')}
                                        className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 transition flex items-center gap-1"
                                    >
                                        <Edit3 size={11} /> Edit Template
                                    </button>
                                )}
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                    Real-time
                                </span>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-400">Generated Message Simulator:</span>
                                <div className="flex bg-slate-800 p-0.5 rounded-xl border border-slate-700">
                                    <button
                                        type="button"
                                        onClick={() => setPreviewType('water')}
                                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition ${
                                            previewType === 'water'
                                                ? 'bg-emerald-500 text-slate-950'
                                                : 'text-slate-400 hover:text-white'
                                        }`}
                                    >
                                        Water Bill
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPreviewType('rent')}
                                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition ${
                                            previewType === 'rent'
                                                ? 'bg-emerald-500 text-slate-950'
                                                : 'text-slate-400 hover:text-white'
                                        }`}
                                    >
                                        Rent Reminder
                                    </button>
                                </div>
                            </div>
                            {/* Phone Chat Bubble Simulation */}
                            <div className="bg-[#0b141a] p-4 rounded-2xl border border-slate-800 font-sans text-xs text-slate-200 shadow-inner leading-relaxed whitespace-pre-line select-text">
                                <div className="bg-[#202c33] p-3.5 rounded-2xl rounded-tl-sm text-slate-100 border border-white/5 space-y-1">
                                    {previewType === 'water' ? sampleWaterBillMessage : sampleRentReminderMessage}
                                </div>
                            </div>
                        </div>

                        {/* Summary Status of Configured Payment Channel */}
                        <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/60 space-y-2 text-xs">
                            <div className="flex items-center justify-between text-slate-400">
                                <span>Active UPI ID:</span>
                                <span className="font-bold text-white font-mono">{formData.upiId || 'Not configured'}</span>
                            </div>
                            <div className="flex items-center justify-between text-slate-400">
                                <span>GPay/PhonePe:</span>
                                <span className="font-bold text-white font-mono">{formData.upiPhone || 'Not configured'}</span>
                            </div>
                            <div className="flex items-center justify-between text-slate-400">
                                <span>Payee Name:</span>
                                <span className="font-bold text-white">{formData.payeeName || 'Default'}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            )}
        </div>
    );
}
