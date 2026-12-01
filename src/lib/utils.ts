import {
    DEFAULT_WATER_RATE,
    DISCOUNTED_WATER_RATE,
    DISCOUNTED_WATER_ROOMS,
    WATER_UNITS_MULTIPLIER,
    MONTHS as CONST_MONTHS,
    IMMUTABLE_ROOMS_DATA,
    RENT_WATER_SERVICE_CHARGE
} from './constants';
import { Tenant, Expense } from '../types';

export const MONTHS = CONST_MONTHS;
export {
    DEFAULT_WATER_RATE,
    DISCOUNTED_WATER_RATE,
    DISCOUNTED_WATER_ROOMS,
    WATER_UNITS_MULTIPLIER,
    IMMUTABLE_ROOMS_DATA,
    RENT_WATER_SERVICE_CHARGE
};

/**
 * Single source of truth for rupee display.
 * Replaces the `₹${n.toLocaleString('en-IN')}` pattern repeated across pages —
 * which silently rendered "₹NaN" for undefined values.
 */
export function formatINR(value: number | null | undefined): string {
    const n = Number(value);
    if (!Number.isFinite(n)) return '₹0';
    return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function getMonthKey(year: number, monthIndex: number): string {
    return `${year}-${MONTHS[monthIndex]}`;
}

export function formatMonthLabel(year: number, monthIndex: number): string {
    return `${MONTHS[monthIndex]} ${year}`;
}

export function isFutureYearMonth(year: number, monthIndex: number, now: Date = new Date()): boolean {
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    if (year > currentYear) return true;
    if (year === currentYear && monthIndex > currentMonth) return true;
    return false;
}

export function isLastDayOfMonth(date: Date = new Date()): boolean {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const tomorrow = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    return tomorrow.getDate() === 1;
}


/**
 * Returns true if the given monthKey ("YYYY-Mon", e.g. "2026-Jan") falls entirely
 * BEFORE the month in which the tenant joined.
 * months equal to the join month are NOT before it (tenant was present for part of it).
 */
export function isMonthBeforeJoinDate(monthKey: string, joinDate: string | null | undefined): boolean {
    if (!joinDate) return false;

    // Parse joinDate parts directly from "YYYY-MM-DD" string to avoid UTC midnight
    // timezone shift (new Date("YYYY-MM-DD") is UTC, which on IST +5:30 rolls back one day).
    const joinParts = joinDate.split('-');
    if (joinParts.length < 2) return false;
    const joinYear = parseInt(joinParts[0], 10);
    const joinMonthIndex = parseInt(joinParts[1], 10) - 1; // convert 1-based month to 0-based
    if (isNaN(joinYear) || isNaN(joinMonthIndex)) return false;

    // Parse monthKey: "2026-Jan" → year=2026, monthIndex=0
    const [yearStr, monStr] = monthKey.split('-');
    const cellYear = parseInt(yearStr, 10);
    const cellMonthIndex = CONST_MONTHS.indexOf(monStr); // 0-based
    if (isNaN(cellYear) || cellMonthIndex === -1) return false;

    if (cellYear < joinYear) return true;
    if (cellYear === joinYear && cellMonthIndex < joinMonthIndex) return true;
    return false;
}

export function findTenantForRoom(tenants: Tenant[] | Record<string, Tenant> | null, roomId: string | null): Tenant | null {
    if (!tenants || !roomId) return null;
    const list = Array.isArray(tenants) ? tenants : Object.values(tenants);
    return list.find(t =>
        String(t.roomId || '').trim() === String(roomId || '').trim() ||
        String(t.roomNo || '').trim() === String(roomId || '').trim()
    ) || null;
}

export function isOccupiedRecord(record: any): boolean {
    if (!record) return false;
    const st = String(record.status || '').trim();
    return st === 'Occupied';
}

// Helper to check if a specific month is covered by Eviction Notice (Zero Payment)
export function isEvictionMonth(tenant: Tenant | null, year: number, monthIndex: number): boolean {
    if (!tenant || !tenant.isEvictionConfirmed || !tenant.evictionNoticeDate) return false;
    const nDate = new Date(tenant.evictionNoticeDate);
    const cellDate = new Date(year, monthIndex, 1);
    const noticeMonthStart = new Date(nDate.getFullYear(), nDate.getMonth(), 1);
    return cellDate >= noticeMonthStart;
}

// Check if a given month is the tenant's first month of occupancy
export function isFirstOccupancyMonth(tenantData: Tenant | null, year: number, monthIndex: number): boolean {
    if (!tenantData?.joinDate) return false;
    const joinDate = new Date(tenantData.joinDate);
    return joinDate.getFullYear() === year && joinDate.getMonth() === monthIndex;
}

// Get the number of days in a given month
export function getDaysInMonth(year: number, monthIndex: number): number {
    return new Date(year, monthIndex + 1, 0).getDate();
}

// Calculate prorated rent for the first month of occupancy
// Formula: (rent / daysInMonth) * billableDays
// billableDays = daysInMonth - (joinDay - 1) - deductionDays
export function getProratedRent(rent: number, joinDate: string, year: number, monthIndex: number, deductionDays: number = 0): number {
    const daysInMonth = getDaysInMonth(year, monthIndex);
    const joinDay = new Date(joinDate).getDate();
    const billableDays = Math.max(0, daysInMonth - (joinDay - 1) - deductionDays);
    return Math.round((rent / daysInMonth) * billableDays);
}

export function getEffectiveRent(tenantData: Tenant | null, year: number, monthIndex: number): number {
    if (!tenantData) return 0;

    // 1. Check Global Eviction Rule
    if (isEvictionMonth(tenantData, year, monthIndex)) return 0;

    // 2. Determine Base Rent (Current or Historical)
    let rent = Number(tenantData.rent) || 0;

    if (tenantData.lastRevision) {
        const revDate = new Date(tenantData.lastRevision);
        const cellDate = new Date(year, monthIndex, 1);
        const revisionMonthStart = new Date(revDate.getFullYear(), revDate.getMonth(), 1);

        // If cell month is BEFORE revision month, use lastRent
        if (cellDate < revisionMonthStart) {
            rent = Number(tenantData.lastRent) || rent;
        }
    }

    // 3. Prorate rent for first month of occupancy (joined mid-month)
    if (isFirstOccupancyMonth(tenantData, year, monthIndex)) {
        const joinDate = new Date(tenantData.joinDate!);
        // Only prorate if tenant didn't join on the 1st
        if (joinDate.getDate() > 1) {
            rent = getProratedRent(rent, tenantData.joinDate!, year, monthIndex, 0);
        }
    }

    return rent;
}

export function computeRentCollectedForMonth(tenants: Tenant[] | Record<string, Tenant> | null, rooms: any, year: number, monthIndex: number): number {
    return computeFinancialsForMonth(tenants, rooms, year, monthIndex).rent;
}

export function computePendingRentForMonth(tenants: Tenant[] | Record<string, Tenant> | null, rooms: any, year: number, monthIndex: number): number {
    return computeFinancialsForMonth(tenants, rooms, year, monthIndex).pending;
}

export function computeFinancialsForMonth(tenants: Tenant[] | Record<string, Tenant> | null, _rooms: any, year: number, monthIndex: number): { rent: number; water: number; total: number; pending: number } {
    const key = getMonthKey(year, monthIndex);
    let data = { rent: 0, water: 0, total: 0, pending: 0 };

    Object.keys(IMMUTABLE_ROOMS_DATA).forEach(roomNo => {
        const roomData = IMMUTABLE_ROOMS_DATA[roomNo];
        const tenantData = findTenantForRoom(tenants, roomData.roomId);
        if (!tenantData) return;

        // EVICTION CHECK: Strictly Exclude from All Financials
        if (isEvictionMonth(tenantData, year, monthIndex)) return;

        const history = tenantData.paymentHistory || {};
        const status = history[key] || null;

        const archived = tenantData.archivedTenant || null;
        const archivedHistory = archived?.paymentHistory || {};
        const archivedStatus = archivedHistory?.[key] || null;

        const useArchived = (!status || status === 'None') && archivedStatus;
        const effectiveStatus = useArchived ? archivedStatus : status;
        const tData = useArchived ? archived : tenantData;

        // Skip months before tenant's move-in month UNLESS payment was recorded as Paid/Rent Only
        if (effectiveStatus !== 'Paid' && effectiveStatus !== 'Rent Only') {
            if (isMonthBeforeJoinDate(key, tenantData.joinDate)) return;
        }

        // Pending Calculation
        if (effectiveStatus === 'Pending') {
            data.pending += getEffectiveRent(tData, year, monthIndex);
            return;
        }

        if (effectiveStatus !== 'Paid' && effectiveStatus !== 'Rent Only') return;

        // Determine Water Rate and calculate Water Component
        const waterRate = useArchived
            ? (archived?.waterRate || getDefaultWaterRateForRoom(roomNo))
            : (tenantData?.waterRate || getDefaultWaterRateForRoom(roomNo));
        const waterCalc = computeWaterForMonth(tData, year, monthIndex, waterRate);
        const waterAmount = (Number.isFinite(waterCalc?.amount) && (waterCalc.amount || 0) > 0) ? waterCalc.amount || 0 : 0;
        const waterComponent = (effectiveStatus === 'Paid') ? (waterAmount + RENT_WATER_SERVICE_CHARGE) : 0;

        const storedTotal = tData?.paymentTotals?.[key];
        let roomTotal = 0;
        let roomRent = 0;

        if (effectiveStatus === 'Paid' && Number.isFinite(Number(storedTotal)) && Number(storedTotal) > 0) {
            roomTotal = Number(storedTotal);
            roomRent = Math.max(0, roomTotal - waterComponent);
        } else {
            roomRent = getEffectiveRent(tData, year, monthIndex);
            roomTotal = roomRent + waterComponent;
        }

        data.rent += roomRent;
        data.water += waterComponent;
        data.total += roomTotal;
    });

    return data;
}

export function sumExpensesForMonth(expenses: Expense[] | null, year: number, monthIndex: number): number {
    const key = getMonthKey(year, monthIndex);
    if (!expenses || !Array.isArray(expenses)) return 0;
    return expenses
        .filter(e => String(e?.monthKey || '') === String(key) && !e?.pendingConfirmation)
        .reduce((sum, e) => sum + (Number(e?.amount) || 0), 0);
}

// WATER CALCULATIONS

export function getDefaultWaterRateForRoom(roomNo: string | null): number {
    const room = String(roomNo || '').trim();
    if (DISCOUNTED_WATER_ROOMS.includes(room)) return DISCOUNTED_WATER_RATE;
    return DEFAULT_WATER_RATE;
}

export function getWaterMonthKey(year: number, monthIndex: number): string {
    return `${year}-${MONTHS[monthIndex]}`;
}

export function getPrevYearMonth(year: number, monthIndex: number): { year: number; monthIndex: number } {
    if (monthIndex > 0) return { year, monthIndex: monthIndex - 1 };
    return { year: year - 1, monthIndex: 11 };
}

export function computeWaterForMonth(tenantData: Tenant | null, year: number, monthIndex: number, waterRate: number): { currentReading: number | null; units: number | null; amount: number | null; meterReset: boolean } {
    const readings = tenantData?.waterReadings || {};
    const resetMap = tenantData?.waterMeterReset || {};
    const currentKey = getWaterMonthKey(year, monthIndex);
    const prev = getPrevYearMonth(year, monthIndex);
    const prevKey = getWaterMonthKey(prev.year, prev.monthIndex);

    const currentReading = readings?.[currentKey];
    const prevReading = readings?.[prevKey];

    const hasCurrent = currentReading !== null && currentReading !== undefined && currentReading !== '';
    const hasPrev = prevReading !== null && prevReading !== undefined && prevReading !== '';

    const currentNum = hasCurrent ? Number(currentReading) : NaN;
    const prevNum = hasPrev ? Number(prevReading) : NaN;

    const isMeterReset = Boolean(resetMap?.[currentKey]);

    // If meter was replaced/reset this month, units are computed from 0 → current.
    if (isMeterReset) {
        if (!Number.isFinite(currentNum)) {
            return { currentReading: null, units: null, amount: null, meterReset: true };
        }
        const units = currentNum * WATER_UNITS_MULTIPLIER;
        const rate = Number.isFinite(waterRate) ? waterRate : DEFAULT_WATER_RATE;
        const amount = Math.round(units * rate);
        return { currentReading: currentNum, units, amount, meterReset: true };
    }

    if (!Number.isFinite(currentNum) || !Number.isFinite(prevNum)) {
        return { currentReading: Number.isFinite(currentNum) ? currentNum : null, units: null, amount: null, meterReset: false };
    }

    const units = (currentNum - prevNum) * WATER_UNITS_MULTIPLIER;
    const rate = Number.isFinite(waterRate) ? waterRate : DEFAULT_WATER_RATE;
    const amount = Math.round(units * rate);
    return { currentReading: currentNum, units, amount, meterReset: false };
}

// RENT REVISION LOGIC
export const RENT_REVISION_WINDOW_DAYS = 30; // 1 month prior

export function getRentRevisionDetails(tenantData: Tenant | null, today: Date = new Date()): { isDue: boolean; daysRemaining?: number; nextDue?: Date; nextDueFormatted?: string; baseDate?: Date; isOverdue?: boolean; isRecentlyCompleted?: boolean; reason?: string } {
    if (!tenantData) return { isDue: false };

    // 1. Check if disabled
    const noRevision = Boolean(tenantData?.noRevision);
    const isEviction = Boolean(tenantData?.isEvictionConfirmed);
    if (noRevision || isEviction) {
        return { isDue: false, reason: isEviction ? 'Eviction in progress' : 'Disabled' };
    }

    // 2. Determine Base Date (Last Revision > Join Date)
    const lastRevStr = tenantData?.lastRevision;
    const joinDateStr = tenantData?.joinDate;

    const parse = (d: string | undefined): Date | null => (d ? new Date(d) : null);

    const lastRev = parse(lastRevStr);
    const joinDate = parse(joinDateStr);
    const baseDate = lastRev || joinDate;

    if (!baseDate) return { isDue: false, reason: 'No date available' };

    // 3. Calculate Next Due Date (Base + 1 Year)
    const nextDue = new Date(baseDate);
    nextDue.setFullYear(nextDue.getFullYear() + 1);

    // 4. Calculate Days Remaining & Days Since Last Revision
    const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const nextDueMidnight = new Date(nextDue.getFullYear(), nextDue.getMonth(), nextDue.getDate());

    const diffTime = nextDueMidnight.getTime() - todayMidnight.getTime();
    const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    let isRecentlyCompleted = false;
    if (lastRev) {
        const lastRevMidnight = new Date(lastRev.getFullYear(), lastRev.getMonth(), lastRev.getDate());
        const daysSinceLastRev = Math.floor((todayMidnight.getTime() - lastRevMidnight.getTime()) / (1000 * 60 * 60 * 24));
        if (daysSinceLastRev >= 0 && daysSinceLastRev <= 30) {
            isRecentlyCompleted = true;
        }
    }

    // 5. Determine Check Status (Due if within 30 days prior or overdue, AND not recently completed)
    const isDue = daysRemaining <= RENT_REVISION_WINDOW_DAYS && !isRecentlyCompleted;
    const nextDueFormatted = `${nextDue.getFullYear()}-${String(nextDue.getMonth() + 1).padStart(2, '0')}-${String(nextDue.getDate()).padStart(2, '0')}`;

    return {
        isDue,
        daysRemaining,
        nextDue,
        nextDueFormatted,
        baseDate,
        isOverdue: daysRemaining < 0,
        isRecentlyCompleted
    };
}

/**
 * Returns a local date key formatted as "YYYY-MM-DD".
 */
export function getLocalDateKey(d: Date = new Date()): string {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Formats a "YYYY-MM-DD" date string for diary display.
 */
export function formatDiaryDate(dateKey: string): string {
    if (!dateKey) return '';
    const parts = dateKey.split('-');
    if (parts.length !== 3) return dateKey;
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const date = new Date(year, month, day);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * Formats a "YYYY-MM-DD" date string with weekday for editor modal.
 */
export function formatDiaryDateWithWeekday(dateKey: string): string {
    if (!dateKey) return '';
    const parts = dateKey.split('-');
    if (parts.length !== 3) return dateKey;
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const date = new Date(year, month, day);
    return date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * Formats an ISO string to a short local time string (e.g. "8:15 PM").
 */
export function formatTimeShort(isoString?: string): string {
    if (!isoString) return '';
    try {
        const d = new Date(isoString);
        return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    } catch {
        return '';
    }
}

/**
 * Builds the formatted UPI payment footer block from global AppSettings.
 */
export function buildUpiFooter(settings?: { upiId?: string; payeeName?: string; upiPhone?: string; paymentNote?: string } | null): string {
    if (!settings?.upiId) {
        return '\n\nPlease pay at the earliest.';
    }
    const payeePart = settings.payeeName ? ` (${settings.payeeName})` : '';
    const phonePart = settings.upiPhone ? `\n*GPay / PhonePe:* ${settings.upiPhone}` : '';
    const noteText = settings.paymentNote || 'Please share the payment screenshot once transferred.';
    return `\n\nPlease transfer the amount to:\n*UPI ID:* ${settings.upiId}${payeePart}${phonePart}\n\n_${noteText}_`;
}

/**
 * Renders a WhatsApp message template by substituting {{variable}} placeholders.
 */
export function renderWhatsAppTemplate(
    template: string | undefined | null,
    fallbackTemplate: string,
    variables: Record<string, string | number | undefined | null>
): string {
    const activeTemplate = (template && template.trim().length > 0) ? template : fallbackTemplate;
    return activeTemplate.replace(/\{\{(\w+)\}\}/g, (match, key) => {
        if (Object.prototype.hasOwnProperty.call(variables, key)) {
            const val = variables[key];
            return val !== undefined && val !== null ? String(val) : '';
        }
        return match;
    });
}

export interface CurrentMonthBillSummary {
    monthKey: string;
    monthLabel: string;
    status: 'Paid' | 'Pending' | 'Partial' | 'Adjusted' | 'NotBilled';
    trafficColor: 'green' | 'red' | 'purple' | 'slate';
    rent: number;
    water: number;
    hasWaterReading: boolean;
    garbage: number;
    totalDue: number;
    paidAmount: number;
    displayAmount: number;
}

/**
 * Computes the active billing month (current month - 1) rent, water, and garbage
 * summary along with its traffic-light payment status for the Tenant Information card.
 */
export function getCurrentMonthBillSummary(
    tenant: Tenant | null | undefined,
    roomNo: string | null | undefined,
    serviceCharge: number = RENT_WATER_SERVICE_CHARGE,
    now: Date = new Date()
): CurrentMonthBillSummary {
    const prev = getPrevYearMonth(now.getFullYear(), now.getMonth());
    const monthKey = getMonthKey(prev.year, prev.monthIndex);
    const monthLabel = formatMonthLabel(prev.year, prev.monthIndex);
    const garbage = Number.isFinite(Number(serviceCharge)) ? Number(serviceCharge) : RENT_WATER_SERVICE_CHARGE;

    if (!tenant) {
        return {
            monthKey,
            monthLabel,
            status: 'NotBilled',
            trafficColor: 'slate',
            rent: 0,
            water: 0,
            hasWaterReading: false,
            garbage,
            totalDue: 0,
            paidAmount: 0,
            displayAmount: 0
        };
    }

    if (tenant.isEvictionConfirmed || isEvictionMonth(tenant, prev.year, prev.monthIndex)) {
        return {
            monthKey,
            monthLabel,
            status: 'Adjusted',
            trafficColor: 'slate',
            rent: 0,
            water: 0,
            hasWaterReading: false,
            garbage,
            totalDue: 0,
            paidAmount: 0,
            displayAmount: 0
        };
    }

    const rawStatus = tenant.paymentHistory?.[monthKey] || 'Pending';
    if (rawStatus !== 'Paid' && rawStatus !== 'Rent Only' && isMonthBeforeJoinDate(monthKey, tenant.joinDate)) {
        return {
            monthKey,
            monthLabel,
            status: 'NotBilled',
            trafficColor: 'slate',
            rent: 0,
            water: 0,
            hasWaterReading: false,
            garbage,
            totalDue: 0,
            paidAmount: 0,
            displayAmount: 0
        };
    }

    const rent = getEffectiveRent(tenant, prev.year, prev.monthIndex);
    const effectiveWaterRate = Number(tenant.waterRate) || getDefaultWaterRateForRoom(roomNo || null);
    const waterCalc = computeWaterForMonth(tenant, prev.year, prev.monthIndex, effectiveWaterRate);
    const hasWaterReading = waterCalc?.amount !== null && waterCalc?.amount !== undefined;
    const water = hasWaterReading ? Number(waterCalc.amount) : 0;
    const totalDue = rent + water + garbage;

    const storedTotal = Number(tenant.paymentTotals?.[monthKey]);
    const hasStoredTotal = Number.isFinite(storedTotal) && storedTotal > 0;

    if (rawStatus === 'Paid') {
        const paidAmount = hasStoredTotal ? storedTotal : totalDue;
        return {
            monthKey,
            monthLabel,
            status: 'Paid',
            trafficColor: 'green',
            rent,
            water,
            hasWaterReading,
            garbage,
            totalDue,
            paidAmount,
            displayAmount: paidAmount
        };
    }

    if (rawStatus === 'Rent Only') {
        const paidAmount = hasStoredTotal ? storedTotal : rent;
        return {
            monthKey,
            monthLabel,
            status: 'Partial',
            trafficColor: 'purple',
            rent,
            water,
            hasWaterReading,
            garbage,
            totalDue,
            paidAmount,
            displayAmount: paidAmount
        };
    }

    return {
        monthKey,
        monthLabel,
        status: 'Pending',
        trafficColor: 'red',
        rent,
        water,
        hasWaterReading,
        garbage,
        totalDue,
        paidAmount: 0,
        displayAmount: totalDue
    };
}
