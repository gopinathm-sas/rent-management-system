import React, { useState } from 'react';
import { useData } from '../contexts/DataContext';
import { useUI } from '../contexts/UIContext';
import { useAuth } from '../contexts/AuthContext';
import {
    findTenantForRoom,
    isOccupiedRecord,
    MONTHS,
    isFutureYearMonth,
    isLastDayOfMonth,
    isMonthBeforeJoinDate,
    getMonthKey,
    formatMonthLabel,
    DEFAULT_WATER_RATE,
    isFirstOccupancyMonth,
    computeWaterForMonth,
    getDefaultWaterRateForRoom,
    computeFinancialsForMonth,
} from '../lib/utils';
import {
    IMMUTABLE_ROOMS_DATA,
    RENT_WATER_SERVICE_CHARGE
} from '../lib/constants';
import { ChevronLeft, ChevronRight, Check, X, Minus } from 'lucide-react';
import ProratedRentDialog from '../components/ProratedRentDialog';

// Status cycle: None -> Pending -> Rent Only -> Paid -> None
const nextStatusOf = (status) =>
    status === 'None' || !status ? 'Pending'
        : status === 'Pending' ? 'Rent Only'
            : status === 'Rent Only' ? 'Paid'
                : 'None';

const statusLabel = (status) => (!status || status === 'None' ? 'Not set' : status);

export default function RentDetails() {
    const { rooms, tenants, loading, updateRentStatus, revertRentStatus, globalYear } = useData();
    const { showToast, confirm } = useUI();
    const { role } = useAuth();
    const isViewer = role === 'viewer';
    const year = globalYear;

    // Prorated rent dialog state
    const [prorateDialog, setProrateDialog] = useState(null);

    /**
     * Captures the exact pre-click state of a cell so it can be restored verbatim.
     * Must be read BEFORE the write — once Firestore round-trips, the old total is gone.
     */
    const snapshotCell = (tenantData, key) => ({
        tenantId: tenantData?.id,
        key,
        status: tenantData?.paymentHistory?.[key] ?? null,
        total: tenantData?.paymentTotals?.[key] ?? null
    });

    const offerUndo = (snapshot, newStatus, roomData, monthIndex) => {
        const where = `Room ${roomData.roomNo} · ${formatMonthLabel(year, monthIndex)}`;
        const message = `${where} → ${statusLabel(newStatus)}`;

        showToast(message, newStatus === 'Paid' ? 'success' : 'info', {
            label: 'Undo',
            onClick: async () => {
                try {
                    await revertRentStatus(snapshot.tenantId, snapshot.key, snapshot.status, snapshot.total);
                    showToast(`Restored to ${statusLabel(snapshot.status)}`, 'success');
                } catch (err) {
                    showToast(`Could not undo: ${err.message}`, 'error');
                }
            }
        });
    };

    if (loading) return <div className="p-12 text-center text-slate-400">Loading rent details...</div>;

    const roomList = Object.keys(IMMUTABLE_ROOMS_DATA).map(key => rooms[key] || IMMUTABLE_ROOMS_DATA[key]).sort((a, b) =>
        String(a.roomNo).localeCompare(String(b.roomNo), undefined, { numeric: true })
    );

    const handleCellClick = async (roomData, monthIndex, currentStatus) => {
        if (isViewer) {
            showToast('Read-only account — rent status cannot be modified.', 'info');
            return;
        }
        const tenantData = findTenantForRoom(tenants, roomData.roomId);
        if (!isOccupiedRecord(tenantData)) return;

        const key = getMonthKey(year, monthIndex);

        // Do not allow editing months before the tenant's join month
        if (isMonthBeforeJoinDate(key, tenantData?.joinDate)) return;

        const currentD = new Date();
        const isCurrentMonth = year === currentD.getFullYear() && monthIndex === currentD.getMonth();
        const isLockedCurrent = isCurrentMonth && !isLastDayOfMonth(currentD) && (!currentStatus || currentStatus === 'None');
        const isLocked = isFutureYearMonth(year, monthIndex) || isLockedCurrent;

        if (isLocked) return;

        // Check if this click would transition to 'Paid' (Rent Only -> Paid)
        // AND this is the first month of occupancy for a new tenant
        const nextStatus = nextStatusOf(currentStatus);

        // Paid -> None is the one destructive step in the cycle: it clears the recorded
        // paymentTotals for the month. Confirm before letting a mis-tap wipe it.
        if (currentStatus === 'Paid') {
            const recordedTotal = tenantData?.paymentTotals?.[key];
            const amountText = Number.isFinite(Number(recordedTotal))
                ? ` The recorded total of ₹${Number(recordedTotal).toLocaleString('en-IN')} will be cleared.`
                : '';

            const ok = await confirm({
                title: `Clear payment for ${formatMonthLabel(year, monthIndex)}?`,
                message: `Room ${roomData.roomNo} is currently marked Paid.${amountText}`,
                confirmText: 'Clear it',
                cancelText: 'Keep as Paid',
                type: 'danger'
            });
            if (!ok) return;
        }

        if (nextStatus === 'Paid' && isFirstOccupancyMonth(tenantData, year, monthIndex)) {
            const joinDay = new Date(tenantData.joinDate).getDate();
            if (joinDay > 1) {
                // Calculate water amount for display in dialog
                const waterRate = (tenantData?.waterRate !== null && tenantData?.waterRate !== undefined && String(tenantData?.waterRate).trim() !== '')
                    ? Number(tenantData.waterRate)
                    : getDefaultWaterRateForRoom(tenantData?.roomNo);
                const water = computeWaterForMonth(tenantData, year, monthIndex, waterRate);
                const waterAmount = (Number.isFinite(water?.amount) ? water.amount : 0) + RENT_WATER_SERVICE_CHARGE;

                // Show prorated rent dialog instead of directly updating
                setProrateDialog({
                    roomData,
                    tenant: tenantData,
                    year,
                    monthIndex,
                    key,
                    currentStatus,
                    waterAmount
                });
                return;
            }
        }

        // Capture state before the write — the old total is unrecoverable afterwards.
        const snapshot = snapshotCell(tenantData, key);

        try {
            await updateRentStatus(roomData.roomId, key, currentStatus, tenantData, year, monthIndex);
            offerUndo(snapshot, nextStatus, roomData, monthIndex);
        } catch (e) {
            // If the error is a water-reading validation error (thrown when attempting to
            // mark 'Paid' without meter readings), show a warning but still advance the
            // cycle to 'None' so the user is never trapped in the current status.
            if (nextStatus === 'Paid') {
                showToast('Water readings missing — skipped to None. Enter readings on the Water Bill page to mark Paid.', 'warning');
                try {
                    // Advance from the would-be 'Paid' state → 'None'
                    await updateRentStatus(roomData.roomId, key, 'Paid', tenantData, year, monthIndex);
                    offerUndo(snapshot, 'None', roomData, monthIndex);
                } catch {
                    // 'Paid' → 'None' never requires validation, so this should not throw.
                    // Silently ignore in case of any unexpected edge case.
                }
            } else {
                showToast(e.message, 'error');
            }
        }
    };

    const handleProrateConfirm = async (deductionDays) => {
        if (!prorateDialog) return;
        const { roomData, key, currentStatus, tenant: tenantData, year: y, monthIndex: mi } = prorateDialog;
        setProrateDialog(null);

        const snapshot = snapshotCell(tenantData, key);

        try {
            await updateRentStatus(roomData.roomId, key, currentStatus, tenantData, y, mi, deductionDays);
            offerUndo(snapshot, 'Paid', roomData, mi);
        } catch (e) {
            // Same fallback: if water readings are missing, don't trap user at Rent Only
            showToast('Water readings missing — skipped to None. Enter readings on the Water Bill page to mark Paid.', 'warning');
            try {
                await updateRentStatus(roomData.roomId, key, 'Paid', tenantData, y, mi);
                offerUndo(snapshot, 'None', roomData, mi);
            } catch {
                // Silently ignore — Paid → None never requires water validation
            }
        }
    };

    // Per-month totals: computed using computeFinancialsForMonth for exact parity across app
    const monthlyTotals = MONTHS.map((_, idx) => {
        return computeFinancialsForMonth(tenants, rooms, year, idx).total;
    });

    return (
        <>
            <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <h2 className="text-3xl font-extrabold text-slate-900">Rent Status</h2>
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                        <span className="font-semibold">Year: {year}</span>
                        <span className="text-xs text-slate-400">(Change in Dashboard)</span>
                    </div>
                </div>

                <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-base text-left whitespace-nowrap">
                            <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                                <tr>
                                    <th className="px-2 py-4 border-r border-slate-200 sticky left-0 bg-slate-50 z-10 w-20 text-center">Room ID</th>
                                    <th className="px-2 py-4 border-r border-slate-200 w-20 text-center">Room No</th>
                                    <th className="px-4 py-4 border-r border-slate-200 w-40">Tenant</th>
                                    {MONTHS.map(m => (
                                        <th key={m} className="px-1 py-4 text-center w-12">{m}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {roomList.map(room => {
                                    const tenant = findTenantForRoom(tenants, room.roomId);
                                    const isOccupied = isOccupiedRecord(tenant);
                                    const tenantName = isOccupied ? (tenant?.tenant || 'Unknown') : 'Vacant';
                                    const history = tenant?.paymentHistory || {};

                                    return (
                                        <tr key={room.roomId} className={isOccupied ? 'hover:bg-slate-50' : 'bg-slate-50/50'}>
                                            <td className="px-2 py-4 border-r border-slate-100 font-bold text-blue-600 sticky left-0 bg-white z-10 text-center">
                                                {room.roomId}
                                            </td>
                                            <td className="px-2 py-4 border-r border-slate-100 font-medium text-center">
                                                {room.roomNo}
                                            </td>
                                            <td className={`px-4 py-4 border-r border-slate-100 font-medium truncate max-w-[160px] ${isOccupied ? 'text-slate-800' : 'text-slate-400 italic'}`} title={tenantName}>
                                                {tenantName}
                                            </td>
                                            {MONTHS.map((month, idx) => {
                                                const key = getMonthKey(year, idx);
                                                const status = history[key] || 'None';
                                                const currentD = new Date();
                                                const isCurrentMonth = year === currentD.getFullYear() && idx === currentD.getMonth();
                                                const isLockedCurrent = isCurrentMonth && !isLastDayOfMonth(currentD) && (!status || status === 'None');
                                                const isLocked = isFutureYearMonth(year, idx) || isLockedCurrent;
                                                const isBeforeJoin = isOccupied && isMonthBeforeJoinDate(key, tenant?.joinDate);

                                                let cellContent = <Minus size={14} className="mx-auto text-slate-300" />;
                                                let cellClass = "cursor-not-allowed bg-slate-100/50";

                                                if (isOccupied) {
                                                    if (isBeforeJoin) {
                                                        // Month predates the tenant's join — show neutral locked cell
                                                        cellContent = <Minus size={14} className="mx-auto text-slate-200" />;
                                                        cellClass = "cursor-not-allowed bg-slate-50";
                                                    } else if (isLocked) {
                                                        cellContent = <Minus size={14} className="mx-auto text-slate-300" />;
                                                        cellClass = "cursor-not-allowed bg-slate-50";
                                                    } else {
                                                        let isSD = false;
                                                        if (tenant.isEvictionConfirmed) {
                                                            if (tenant.evictionNoticeDate) {
                                                                const nDate = new Date(tenant.evictionNoticeDate);
                                                                const noticeMonthStart = new Date(nDate.getFullYear(), nDate.getMonth(), 1);
                                                                const cellMonthStart = new Date(year, idx, 1);
                                                                if (cellMonthStart >= noticeMonthStart) {
                                                                    isSD = true;
                                                                }
                                                            } else {
                                                                isSD = true;
                                                            }
                                                        }

                                                        if (isSD) {
                                                            cellContent = <span className="text-[10px] font-black text-cyan-600">SD</span>;
                                                            cellClass = "cursor-not-allowed bg-cyan-50";
                                                        } else if (status === 'Paid') {
                                                            cellContent = <Check size={16} className="mx-auto text-green-600" strokeWidth={3} />;
                                                            cellClass = "cursor-pointer bg-green-50 hover:bg-green-100";
                                                        } else if (status === 'Pending') {
                                                            cellContent = <X size={16} className="mx-auto text-amber-600" strokeWidth={3} />;
                                                            cellClass = "cursor-pointer bg-amber-50 hover:bg-amber-100";
                                                        } else if (status === 'Rent Only') {
                                                            cellContent = <Check size={16} className="mx-auto text-purple-600" strokeWidth={3} />;
                                                            cellClass = "cursor-pointer bg-purple-50 hover:bg-purple-100";
                                                        } else {
                                                            cellContent = <Minus size={14} className="mx-auto text-slate-400" />;
                                                            cellClass = "cursor-pointer bg-white hover:bg-slate-50";
                                                        }
                                                    }
                                                }

                                                return (
                                                    <td
                                                        key={key}
                                                        className={`px-1 py-4 border-r border-slate-100 text-center transition-colors ${cellClass}`}
                                                        onClick={() => handleCellClick(room, idx, status)}
                                                        title={isOccupied ? (isBeforeJoin ? 'Before join date' : isLocked ? 'Locked' : status) : 'Vacant'}
                                                    >
                                                        {cellContent}
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden mt-8">
                    <div className="p-6 border-b border-slate-100 bg-emerald-50/50">
                        <h3 className="text-xl font-bold text-emerald-900">Rent and Water</h3>
                        <p className="text-sm text-emerald-700 mt-1">
                            Rent and Water Details (Water Calculation Disabled Temporarily for Debugging)
                        </p>
                    </div>
                    <div className="overflow-x-auto text-sm">
                        <table className="w-full text-left whitespace-nowrap">
                            <thead className="bg-emerald-100 text-emerald-900 font-bold">
                                <tr>
                                    <th className="px-2 py-4 sticky left-0 bg-emerald-100 z-10 w-20 text-center">Room ID</th>
                                    <th className="px-2 py-4 border-r border-emerald-200/50 w-20 text-center">Room No</th>
                                    <th className="px-4 py-4 border-r border-emerald-200/50 w-40">Tenant Name</th>
                                    {Array.from({ length: 12 }).map((_, i) => (
                                        <th key={i} className="px-1 py-4 text-center min-w-[70px]">
                                            {formatMonthLabel(year, i).split(' ')[0]}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-emerald-50">
                                {roomList.map(room => {
                                    const tenant = findTenantForRoom(tenants, room.roomId);
                                    const isOccupied = tenant && tenant.status === 'Occupied';
                                    return (
                                        <tr key={room.roomId} className="hover:bg-slate-50 transition">
                                            <td className="px-2 py-4 font-bold text-blue-600 sticky left-0 bg-white shadow-[1px_0_5px_-2px_rgba(0,0,0,0.1)] text-center">
                                                {room.roomId}
                                            </td>
                                            <td className="px-2 py-4 border-r border-slate-100 font-medium text-slate-700 text-center">
                                                {room.roomNo}
                                            </td>
                                            <td className="px-4 py-4 border-r border-slate-100 font-medium text-slate-900 truncate max-w-[160px]" title={isOccupied ? tenant.tenant : 'Vacant'}>
                                                {isOccupied ? tenant.tenant : <span className="text-slate-400 italic">Vacant</span>}
                                            </td>
                                            {Array.from({ length: 12 }).map((_, i) => {
                                                const key = `${year}-${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][i]}`;
                                                let display = '-';
                                                let cellClass = "text-slate-300";

                                                if (tenant) {
                                                    const history = tenant.paymentHistory || {};
                                                    const totals = tenant.paymentTotals || {};
                                                    const status = history[key];

                                                    let effectiveRent = Number(tenant.rent);

                                                    if (tenant.lastRevision) {
                                                        const revDate = new Date(tenant.lastRevision);
                                                        const cellDate = new Date(year, i, 1);
                                                        const revisionMonthStart = new Date(revDate.getFullYear(), revDate.getMonth(), 1);
                                                        if (cellDate < revisionMonthStart) {
                                                            effectiveRent = Number(tenant.lastRent) || effectiveRent;
                                                        }
                                                    }

                                                    // DEBUG: Bypass computeWaterForMonth
                                                    const waterTotal = RENT_WATER_SERVICE_CHARGE;

                                                    let isEvictionMonth = false;
                                                    if (tenant.isEvictionConfirmed && tenant.evictionNoticeDate) {
                                                        const nDate = new Date(tenant.evictionNoticeDate);
                                                        const cellDate = new Date(year, i, 1);
                                                        const noticeMonthStart = new Date(nDate.getFullYear(), nDate.getMonth(), 1);

                                                        if (cellDate >= noticeMonthStart) {
                                                            isEvictionMonth = true;
                                                            effectiveRent = 0;
                                                        }
                                                    }

                                                    if (status === 'Paid') {
                                                        if (isEvictionMonth) {
                                                            display = '0';
                                                            cellClass = "text-slate-900 font-bold";
                                                        } else {
                                                            const total = totals[key];
                                                            if (Number.isFinite(total)) {
                                                                display = total.toLocaleString('en-IN');
                                                                cellClass = "text-slate-900 font-bold";
                                                            } else {
                                                                // Display effective rent + simplified water
                                                                display = (effectiveRent + waterTotal).toLocaleString('en-IN');
                                                                cellClass = "text-slate-900 font-bold";
                                                            }
                                                        }
                                                    }
                                                }

                                                return (
                                                    <td key={i} className={`px-1 py-4 text-center ${cellClass} border-r border-slate-50`}>
                                                        {display}
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    )
                                })}
                            </tbody>
                            <tfoot className="border-t-2 border-emerald-200 bg-emerald-50">
                                <tr>
                                    <td className="px-2 py-3 sticky left-0 bg-emerald-50 z-10" />
                                    <td className="px-2 py-3" />
                                    <td className="px-4 py-3 text-xs font-bold text-emerald-700 uppercase tracking-wide border-r border-slate-100">
                                        Total Collected
                                    </td>
                                    {monthlyTotals.map((total, idx) => (
                                        <td key={idx} className="px-1 py-3 text-center border-r border-slate-50">
                                            {total > 0 ? (
                                                <span className="text-sm font-bold text-emerald-800">
                                                    ₹{total.toLocaleString('en-IN')}
                                                </span>
                                            ) : (
                                                <span className="text-slate-300 text-xs">—</span>
                                            )}
                                        </td>
                                    ))}
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
            </div>

            {/* Prorated Rent Dialog */}
            {prorateDialog && (
                <ProratedRentDialog
                    tenant={prorateDialog.tenant}
                    year={prorateDialog.year}
                    monthIndex={prorateDialog.monthIndex}
                    waterAmount={prorateDialog.waterAmount}
                    onConfirm={handleProrateConfirm}
                    onCancel={() => setProrateDialog(null)}
                />
            )}
        </>
    );
}
