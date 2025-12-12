'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Truck, Calendar, Clock, Package, AlertTriangle, X, Edit, Trash2, Zap, PenSquare } from 'lucide-react';
import { formatDate, formatTime } from '@/lib/format';

// --- Interfaces ---
interface Dock {
    id: number;
    dock_name: string;
    max_capacity: number;
}

interface Booking {
    id: string;
    booking_ref: string;
    dock_id: number;
    expected_arrival_time: string; // "HH:MM:SS"
    expected_unload_duration: any; // Postgres interval
    supplier_id: string;
    truck_type: string;
    is_urgent: boolean;
    truck_license_plate: string;
    driver_phone: string; // New Field
    status: string;
    scheduled_date: string;
    is_locked: boolean;
}

interface Item {
    id: number;
    po_number: string;
    product_name: string;
    quantity: number;
}

interface TruckStandard {
    truck_type: string;
    min_duration_minutes: number;
    max_duration_minutes: number;
}

// --- Constants ---
const START_HOUR = 8; // 08:00
const END_HOUR = 17.5;  // 17:30 (To ensure 17:00 slot is visible)
const SLOT_DURATION = 30; // minutes
const TOTAL_SLOTS = (END_HOUR - START_HOUR) * (60 / SLOT_DURATION);

// Helper to generate time labels
const generateTimeLabels = () => {
    const labels = [];
    for (let i = 0; i <= TOTAL_SLOTS; i++) {
        const totalMinutes = START_HOUR * 60 + i * SLOT_DURATION;
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        labels.push(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`);
    }
    return labels;
};

const TIME_LABELS = generateTimeLabels();

export default function GanttBookingPage() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();

    // Refs for Scroll Sync
    const headerRef = useRef<HTMLDivElement>(null);
    const bodyRef = useRef<HTMLDivElement>(null);
    const dateInputRef = useRef<HTMLInputElement>(null);

    // State
    const [currentDate, setCurrentDate] = useState(() => {
        const d = new Date();
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    });
    const [docks, setDocks] = useState<Dock[]>([]);
    const [bookings, setBookings] = useState<Booking[]>([]);
    const [draftItems, setDraftItems] = useState<Item[]>([]);
    const [truckStandards, setTruckStandards] = useState<TruckStandard[]>([]);
    const [bookingItems, setBookingItems] = useState<Item[]>([]); // New state for booking items

    // Modal State
    const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
    const [isManageModalOpen, setIsManageModalOpen] = useState(false);
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
    const [isPrintConfirmOpen, setIsPrintConfirmOpen] = useState(false);
    const [selectedSlot, setSelectedSlot] = useState<{ dockId: number, time: string } | null>(null);
    const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
    const [isUrgentMode, setIsUrgentMode] = useState(false);
    const [isEditing, setIsEditing] = useState(false);

    const [bookingForm, setBookingForm] = useState({
        item_ids: [] as number[],
        truck_license_plate: '',
        driver_phone: '',
        truck_type: '4W',
        is_urgent: false,
        duration_minutes: 30
    });
    const [submitting, setSubmitting] = useState(false);

    // --- Effects ---
    useEffect(() => {
        if (!authLoading && !user) {
            router.push('/login');
            return;
        }
        if (user?.supplier_id || user?.role === 'admin') {
            fetchDocks();
            fetchDraftItems();
            fetchTruckStandards();
        }
    }, [user, authLoading]);

    useEffect(() => {
        if (user?.supplier_id || user?.role === 'admin') {
            fetchBookings();
        }
    }, [currentDate, user]);

    // Scroll Sync Handler
    const handleScroll = () => {
        if (headerRef.current && bodyRef.current) {
            headerRef.current.scrollLeft = bodyRef.current.scrollLeft;
        }
    };

    // --- Data Fetching ---
    const fetchDocks = async () => {
        try {
            const res = await fetch('/api/docks');
            const data = await res.json();
            if (Array.isArray(data)) setDocks(data);
            else console.error('Docks not array:', data);
        } catch (error) { console.error('Failed to fetch docks', error); }
    };

    // ... (inside handleBookingClick)


    // ... (inside modal render)


    const fetchBookings = async () => {
        try {
            const res = await fetch(`/api/bookings?date=${currentDate}`);
            setBookings(await res.json());
        } catch (error) { console.error('Failed to fetch bookings', error); }
    };

    const fetchDraftItems = async () => {
        if (!user?.supplier_id) return;
        try {
            const res = await fetch(`/api/items?supplier_id=${user.supplier_id}&status=DRAFT`);
            setDraftItems(await res.json());
        } catch (error) { console.error('Failed to fetch draft items', error); }
    };

    const fetchTruckStandards = async () => {
        try {
            const res = await fetch('/api/truck-standards');
            setTruckStandards(await res.json());
        } catch (error) { console.error('Failed to fetch truck standards', error); }
    };

    const fetchBookingItems = async (bookingId: string) => {
        try {
            const res = await fetch(`/api/items?booking_id=${bookingId}`);
            const data = await res.json();
            if (Array.isArray(data)) {
                setBookingItems(data);
            } else {
                console.error('Failed to load items:', data);
                setBookingItems([]);
            }
        } catch (error) {
            console.error('Failed to fetch booking items', error);
            setBookingItems([]);
        }
    };

    // --- Helpers ---
    const getDurationForTruckType = (truckType: string): number => {
        // 4W -> 30 mins
        if (truckType === '4W') return 30;
        // 6W - 12W -> 60 mins
        if (['6W', '10W', '12W'].includes(truckType)) return 60;
        // 18W - 22W (Trailer) -> 120 mins
        if (['18W', '22W', 'Trailer'].includes(truckType)) return 120;

        // Fallback for unknown types (safeguard)
        return 60;
    };

    const handleDateChange = (days: number) => {
        const date = new Date(currentDate);
        date.setDate(date.getDate() + days);
        setCurrentDate(date.toISOString().split('T')[0]);
    };

    const getSlotIndex = (timeStr: string) => {
        const [h, m] = timeStr.split(':').map(Number);
        const totalMinutes = h * 60 + m;
        const startMinutes = START_HOUR * 60;
        return Math.floor((totalMinutes - startMinutes) / SLOT_DURATION);
    };

    const getDurationSlots = (durationInterval: any) => {
        if (typeof durationInterval === 'string') {
            const match = durationInterval.match(/(\d+)\s*minutes?/);
            if (match && match[1]) {
                return parseInt(match[1]) / SLOT_DURATION;
            }
        }
        if (typeof durationInterval === 'object' && durationInterval.minutes) return durationInterval.minutes / SLOT_DURATION;
        if (typeof durationInterval === 'object' && durationInterval.hours) return (durationInterval.hours * 60) / SLOT_DURATION;
        return 2;
    };

    const isSlotOccupied = (dockId: number, slotIndex: number, ignoreBookingId?: string) => {
        return bookings.some(b => {
            if (b.id === ignoreBookingId) return false;
            if (b.dock_id !== dockId) return false;
            const startSlot = getSlotIndex(b.expected_arrival_time);
            const duration = getDurationSlots(b.expected_unload_duration);
            return slotIndex >= startSlot && slotIndex < startSlot + duration;
        });
    };

    const checkOverlap = (dockId: number, startTime: string, durationMinutes: number, ignoreBookingId?: string) => {
        const startSlot = getSlotIndex(startTime);
        const slotsNeeded = durationMinutes / SLOT_DURATION;

        for (let i = 0; i < slotsNeeded; i++) {
            if (isSlotOccupied(dockId, startSlot + i, ignoreBookingId)) return true;
        }
        return false;
    };

    const isPastCutOff = (dateStr: string) => {
        const scheduledDate = new Date(dateStr);
        const cutOffDate = new Date(scheduledDate);
        cutOffDate.setDate(cutOffDate.getDate() - 1);
        cutOffDate.setHours(16, 0, 0, 0); // 4 PM the day before
        return new Date() > cutOffDate;
    };

    // --- Handlers ---
    const handleCellClick = (dockId: number, timeLabel: string) => {
        const slotIndex = getSlotIndex(timeLabel);
        if (isSlotOccupied(dockId, slotIndex)) return;

        // 4 PM Rule Check (Frontend)
        if (!isUrgentMode && user?.role !== 'admin') {
            const today = new Date().toISOString().split('T')[0];
            if (currentDate <= today) {
                alert('Booking must be made at least 1 day in advance. Same-day booking is not allowed.');
                return;
            }

            if (isPastCutOff(currentDate)) {
                alert('Cannot book after 16:00 of the previous day. Use "Urgent Booking" if needed.');
                return;
            }
        }

        setSelectedSlot({ dockId, time: timeLabel });
        setIsEditing(false);

        const defaultTruck = '4W';
        const fixedDuration = getDurationForTruckType(defaultTruck);

        setBookingForm({
            item_ids: [],
            truck_license_plate: '',
            driver_phone: '',
            truck_type: defaultTruck,
            is_urgent: isUrgentMode,
            duration_minutes: fixedDuration
        });
        setIsBookingModalOpen(true);
    };

    const handleBookingClick = (booking: Booking) => {
        // Only allow click if Admin or Owner
        if (user?.role === 'admin' || booking.supplier_id === user?.supplier_id) {
            console.log('Clicked booking:', booking);
            setSelectedBooking(booking);
            setBookingItems([]);
            fetchBookingItems(booking.id);
            setIsManageModalOpen(true);
        } else {
            // Prevent interaction for others
            console.log('Access denied to booking details');
        }
    };

    const handleEditBooking = () => {
        if (!selectedBooking) return;

        let duration = 30;
        if (typeof selectedBooking.expected_unload_duration === 'string') {
            const match = selectedBooking.expected_unload_duration.match(/(\d+)/);
            if (match) duration = parseInt(match[1]);
        } else if (typeof selectedBooking.expected_unload_duration === 'object') {
            duration = (selectedBooking.expected_unload_duration.minutes || 0) + (selectedBooking.expected_unload_duration.hours || 0) * 60;
        }

        setBookingForm({
            item_ids: [],
            truck_license_plate: selectedBooking.truck_license_plate,
            driver_phone: selectedBooking.driver_phone || '',
            truck_type: selectedBooking.truck_type,
            is_urgent: selectedBooking.is_urgent,
            duration_minutes: getDurationForTruckType(selectedBooking.truck_type)
        });

        setSelectedSlot({
            dockId: selectedBooking.dock_id,
            time: selectedBooking.expected_arrival_time
        });

        setIsEditing(true);
        setIsManageModalOpen(false);
        setIsBookingModalOpen(true);
    };

    const handleBookingSubmit = async () => {
        if (!selectedSlot) return;

        const ignoreId = isEditing && selectedBooking ? selectedBooking.id : undefined;
        if (checkOverlap(selectedSlot.dockId, selectedSlot.time, bookingForm.duration_minutes, ignoreId)) {
            alert('Slot is occupied or overlaps with another booking.');
            return;
        }

        setSubmitting(true);
        try {
            if (isEditing && selectedBooking) {
                // UPDATE
                const payload = {
                    truck_license_plate: bookingForm.truck_license_plate,
                    driver_phone: bookingForm.driver_phone,
                    truck_type: bookingForm.truck_type,
                    is_urgent: bookingForm.is_urgent,
                    // Note: Dock and Time are NOT editable in this simple modal for Supplier, 
                    // they have to cancel and rebook to change time/dock usually, 
                    // BUT the prompt says "Edit" button.
                    // If we want to allow changing time, we need to update selectedSlot or allow picking new slot.
                    // For now, let's assume Edit only updates Truck/Duration/Urgency unless we implement drag/drop or full edit.
                    // However, the Admin Edit Modal allows changing everything.
                    // Supplier Edit Modal currently re-opens the Booking Modal which shows the *current* slot.
                    // If they want to change time, they might need to cancel/rebook or we add time picker.
                    // Let's stick to updating details for now.
                    user_role: user.role
                };

                const res = await fetch(`/api/bookings/${selectedBooking.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                const result = await res.json();
                if (res.ok) {
                    alert('Booking Updated Successfully!');
                    setIsBookingModalOpen(false);
                    fetchBookings();
                } else {
                    alert(`Error: ${result.message || result.error}`);
                }

            } else {
                // CREATE
                const payload = {
                    supplier_id: user.supplier_id,
                    scheduled_date: currentDate,
                    expected_arrival_time: selectedSlot.time,
                    item_ids: bookingForm.item_ids,
                    truck_license_plate: bookingForm.truck_license_plate,
                    driver_phone: bookingForm.driver_phone,
                    truck_type: bookingForm.truck_type,
                    is_urgent: bookingForm.is_urgent,
                    dock_id: selectedSlot.dockId,
                    expected_unload_duration: `${bookingForm.duration_minutes} minutes`,
                    user_role: user.role
                };

                const res = await fetch('/api/bookings/create', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                const result = await res.json();
                if (res.ok) {
                    alert(`Booking Successful! Ref: ${result.booking_ref}`);
                    setIsBookingModalOpen(false);
                    fetchBookings();
                    fetchDraftItems(); // Refresh items
                } else {
                    alert(`Error: ${result.message || result.error}`);
                }
            }
        } catch (error) {
            console.error('Booking failed', error);
            alert('Booking failed');
        } finally {
            setSubmitting(false);
        }
    };

    const handleCancelBooking = async () => {
        if (!selectedBooking) return;
        setIsDeleteConfirmOpen(true);
    };

    const confirmCancelBooking = async () => {
        if (!selectedBooking) return;

        setSubmitting(true);
        try {
            const res = await fetch(`/api/bookings/${selectedBooking.id}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user_role: user.role })
            });
            const result = await res.json();

            if (res.ok) {
                alert('Booking Cancelled Successfully');
                setIsDeleteConfirmOpen(false);
                setIsManageModalOpen(false);
                fetchBookings();
                fetchDraftItems();
            } else {
                alert(`Error: ${result.error}`);
            }
        } catch (error) {
            console.error('Cancel failed', error);
            alert('Cancel failed');
        } finally {
            setSubmitting(false);
        }
    };

    const handlePrintClick = () => {
        if (!selectedBooking) return;
        // If already locked, just open print page directly
        if (selectedBooking.is_locked) {
            window.open(`/supplier/book/print/${selectedBooking.id}`, '_blank');
        } else {
            setIsPrintConfirmOpen(true);
        }
    };

    const confirmPrint = async () => {
        if (!selectedBooking) return;
        setSubmitting(true);
        try {
            // Lock the booking
            const res = await fetch(`/api/bookings/${selectedBooking.id}/lock`, {
                method: 'POST',
            });

            if (res.ok) {
                // Determine origin
                const finalBooking = await res.json();

                // Update local state to reflect lock immediately
                setBookings(prev => prev.map(b => b.id === finalBooking.id ? { ...b, is_locked: true } : b));
                setSelectedBooking(prev => prev ? { ...prev, is_locked: true } : null);

                setIsPrintConfirmOpen(false);
                // Open Print Page (New Tab)
                window.open(`/supplier/book/print/${selectedBooking.id}`, '_blank');
            } else {
                const err = await res.json();
                alert(`Failed to lock booking: ${err.error}`);
            }
        } catch (error) {
            console.error('Print lock failed', error);
            alert('Failed to process print request');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="flex flex-col h-full bg-slate-50 rounded-xl overflow-hidden shadow-sm border border-slate-200">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center shadow-sm z-20">
                <div className="flex items-center gap-4">
                    {/* Removed Back Button */}
                    <div className="p-2 bg-blue-50/50 rounded-lg">
                        <Calendar className="text-blue-600" size={24} />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold text-slate-800">Booking Schedule</h1>
                        <p className="text-xs text-slate-400">Manage your delivery slots</p>
                    </div>
                </div>

                <div className="flex items-center gap-4 bg-slate-100 p-1 rounded-lg">
                    <button onClick={() => handleDateChange(-1)} className="p-2 hover:bg-white rounded-md transition-all shadow-sm"><ChevronLeft size={20} /></button>
                    <div className="relative group">
                        <div
                            className="relative z-10 flex items-center gap-2 px-4 py-1 font-semibold text-lg cursor-pointer hover:bg-white rounded-md transition-colors min-w-[200px] justify-center bg-slate-50 border border-transparent hover:border-slate-200"
                            onClick={(e) => {
                                e.preventDefault(); // Prevent double triggering
                                try {
                                    if (dateInputRef.current?.showPicker) {
                                        dateInputRef.current.showPicker();
                                    } else {
                                        dateInputRef.current?.click();
                                    }
                                } catch (err) {
                                    console.error('Picker failed:', err);
                                    // Fallback: If showPicker fails/doesn't exist, try clicking the input directly
                                    // Be careful of loops: we need to ensure the logic doesn't loop if input is clicked.
                                    // Since input is z-0 and div is z-10, user clicks div. Logic clicks input.
                                    // Input click bubbles to div? Yes.
                                    // But input click event is distinct?
                                    // To be safer, rely on showPicker mostly.
                                }
                            }}
                        >
                            <Calendar size={18} className="text-slate-500" />
                            <span className="text-slate-700">
                                {new Date(currentDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                            </span>
                        </div>
                        <input
                            ref={dateInputRef}
                            type="date"
                            className="absolute inset-0 opacity-0 w-full h-full z-0 pointer-events-none"
                            value={currentDate}
                            onChange={(e) => setCurrentDate(e.target.value)}
                            onClick={(e) => e.stopPropagation()} // Stop bubbling
                        />
                    </div>
                    <button onClick={() => handleDateChange(1)} className="p-2 hover:bg-white rounded-md transition-all shadow-sm"><ChevronRight size={20} /></button>
                    <button onClick={() => {
                        const d = new Date();
                        const year = d.getFullYear();
                        const month = String(d.getMonth() + 1).padStart(2, '0');
                        const day = String(d.getDate()).padStart(2, '0');
                        setCurrentDate(`${year}-${month}-${day}`);
                    }} className="px-3 py-1 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-md">Today</button>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setIsUrgentMode(!isUrgentMode)}
                        className={`px-3 py-1 text-sm font-bold rounded-md transition-colors flex items-center gap-2 ${isUrgentMode ? 'bg-red-600 text-white shadow-lg animate-pulse' : 'bg-red-50 text-red-600 hover:bg-red-100'}`}
                    >
                        {isUrgentMode ? (
                            <>
                                <Zap size={16} fill="white" /> Urgent Mode ON
                            </>
                        ) : (
                            <>
                                <Zap size={16} /> Request Urgent Booking
                            </>
                        )}
                    </button>
                </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 overflow-hidden flex flex-col p-6">
                {/* ... (leaving main content mostly as matching is tricky for large blocks) ... */}
                {/* Re-using context to locate replacement area for modal header */}
                <div className="bg-white border border-slate-200 rounded-xl shadow-sm flex-1 flex flex-col overflow-hidden">
                    {/* Timeline Header */}
                    <div className="flex border-b border-slate-200 bg-slate-50">
                        <div className="w-48 flex-shrink-0 p-4 font-bold text-slate-700 border-r border-slate-200 sticky left-0 bg-slate-50 z-10">
                            Docks / Time
                        </div>
                        <div
                            className="flex-1 overflow-x-auto hide-scrollbar [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']"
                            ref={headerRef}
                        >
                            <div className="flex" style={{ width: `${TOTAL_SLOTS * 80}px` }}>
                                {TIME_LABELS.slice(0, -1).map((time, i) => (
                                    <div key={i} className="w-[80px] flex-shrink-0 py-3 flex items-center justify-center text-[10px] font-semibold text-slate-500 border-r border-slate-100">
                                        {time}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Grid Body */}
                    <div
                        className="flex-1 overflow-y-auto overflow-x-auto relative"
                        ref={bodyRef}
                        onScroll={handleScroll}
                    >
                        {docks.map(dock => (
                            <div key={dock.id} className="flex border-b border-slate-100 hover:bg-slate-50/50 transition-colors relative group">
                                <div className="w-48 flex-shrink-0 p-4 font-medium text-slate-700 border-r border-slate-200 sticky left-0 bg-white group-hover:bg-slate-50/50 z-10 flex items-center justify-between">
                                    <span>{dock.dock_name}</span>
                                </div>

                                <div className="flex relative" style={{ width: `${TOTAL_SLOTS * 80}px` }}>
                                    {Array.from({ length: TOTAL_SLOTS }).map((_, i) => (
                                        <div
                                            key={i}
                                            className={`w-[80px] flex-shrink-0 border-r border-slate-100 h-16 cursor-pointer transition-colors ${isUrgentMode ? 'hover:bg-red-50' : 'hover:bg-blue-50'}`}
                                            onClick={() => handleCellClick(dock.id, TIME_LABELS[i])}
                                        ></div>
                                    ))}

                                    {bookings.filter(b => b.dock_id === dock.id).map(booking => {
                                        const startSlot = getSlotIndex(booking.expected_arrival_time);
                                        const duration = getDurationSlots(booking.expected_unload_duration);

                                        if (startSlot < 0) return null;

                                        const isMyBooking = booking.supplier_id === user?.supplier_id;
                                        const isAdmin = user?.role === 'admin';

                                        const canViewDetails = isMyBooking || isAdmin;

                                        return (
                                            <div
                                                key={booking.id}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (canViewDetails) handleBookingClick(booking);
                                                }}
                                                className={`absolute top-1 bottom-1 rounded-md shadow-sm border flex items-center justify-center gap-2 text-xs font-medium transition-all z-0 
                                                    ${isMyBooking ? 'bg-blue-100 border-blue-300 text-blue-700 hover:scale-[1.02] hover:shadow-md cursor-pointer' :
                                                        isAdmin ? 'bg-purple-100 border-purple-300 text-purple-700 hover:scale-[1.02] hover:shadow-md cursor-pointer' :
                                                            'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-70'}`}
                                                style={{
                                                    left: `${startSlot * 80}px`,
                                                    width: `${duration * 80 - 4}px`
                                                }}
                                                title={canViewDetails
                                                    ? `Ref: ${booking.booking_ref}\nTime: ${booking.expected_arrival_time}\nTruck: ${booking.truck_type}`
                                                    : 'Slot Booked'}
                                            >
                                                {canViewDetails ? (
                                                    <>
                                                        <Truck size={14} />
                                                        <span className="truncate">{booking.booking_ref}</span>
                                                    </>
                                                ) : (
                                                    <span className="truncate italic">Booked</span>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </main>

            {/* Booking Modal (Create/Edit) */}
            {isBookingModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 m-4 animate-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                                {isEditing ? <PenSquare className="text-blue-600" size={24} /> : <Calendar className="text-blue-600" size={24} />}
                                {isEditing ? 'Edit Booking' : 'Create Booking'}
                            </h2>
                            <button onClick={() => setIsBookingModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-2xl">&times;</button>
                        </div>

                        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
                            {!isEditing && (
                                <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
                                    <h3 className="font-semibold text-blue-800 mb-2">Select Items to Ship</h3>
                                    {draftItems.length === 0 ? (
                                        <p className="text-sm text-blue-600">No draft items available.</p>
                                    ) : (
                                        <div className="space-y-2">
                                            {draftItems.map(item => (
                                                <label key={item.id} className="flex items-center gap-3 p-2 bg-white rounded-lg border border-blue-100 cursor-pointer hover:border-blue-300 transition-colors">
                                                    <input
                                                        type="checkbox"
                                                        checked={bookingForm.item_ids.includes(item.id)}
                                                        onChange={(e) => {
                                                            const ids = e.target.checked
                                                                ? [...bookingForm.item_ids, item.id]
                                                                : bookingForm.item_ids.filter(id => id !== item.id);
                                                            setBookingForm({ ...bookingForm, item_ids: ids });
                                                        }}
                                                        className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                                                    />
                                                    <div className="flex-1 text-sm">
                                                        <span className="font-medium text-slate-700">{item.po_number}</span>
                                                        <span className="text-slate-500 mx-2">|</span>
                                                        <span className="text-slate-600">{item.product_name}</span>
                                                        <span className="float-right font-bold text-slate-700">x{item.quantity}</span>
                                                    </div>
                                                </label>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">License Plate</label>
                                    <input
                                        type="text"
                                        className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                        value={bookingForm.truck_license_plate}
                                        onChange={(e) => setBookingForm({ ...bookingForm, truck_license_plate: e.target.value })}
                                        placeholder="Ex: 1AB-1234"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Driver Phone *</label>
                                    <input
                                        type="tel"
                                        className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                        value={bookingForm.driver_phone}
                                        onChange={(e) => setBookingForm({ ...bookingForm, driver_phone: e.target.value })}
                                        placeholder="08x-xxx-xxxx"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Truck Type</label>
                                    <select
                                        className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                        value={bookingForm.truck_type}
                                        onChange={(e) => {
                                            const newType = e.target.value;
                                            const newDuration = getDurationForTruckType(newType);
                                            setBookingForm({ ...bookingForm, truck_type: newType, duration_minutes: newDuration });
                                        }}
                                    >
                                        <option value="4W">4W</option>
                                        <option value="6W">6W</option>
                                        <option value="10W">10W</option>
                                        <option value="12W">12W</option>
                                        <option value="18W">18W</option>
                                        <option value="22W">22W</option>
                                        <option value="Trailer">Trailer</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Duration (minutes)</label>
                                <div className="p-2 bg-slate-100 border border-slate-300 rounded-lg text-slate-600 font-medium">
                                    {bookingForm.duration_minutes} minutes (Fixed for {bookingForm.truck_type})
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    id="isUrgent"
                                    checked={bookingForm.is_urgent}
                                    onChange={(e) => setBookingForm({ ...bookingForm, is_urgent: e.target.checked })}
                                    className="w-4 h-4 text-red-600 rounded border-slate-300 focus:ring-red-500"
                                    disabled={!isUrgentMode}
                                />
                                <label htmlFor="isUrgent" className="text-sm font-semibold text-slate-700">Mark as Urgent</label>
                            </div>
                        </div>

                        <div className="mt-8 flex gap-3">
                            <button onClick={() => setIsBookingModalOpen(false)} className="flex-1 py-3 text-slate-600 font-semibold hover:bg-slate-100 rounded-xl transition-colors">Cancel</button>
                            <button
                                onClick={handleBookingSubmit}
                                disabled={submitting}
                                className="flex-1 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all"
                            >
                                {submitting ? 'Processing...' : (isEditing ? 'Update Booking' : 'Confirm Booking')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Manage Modal */}
            {isManageModalOpen && selectedBooking && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl p-6 m-4 animate-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
                            <h2 className="text-xl font-bold text-slate-800">Booking Details</h2>
                            <button onClick={() => setIsManageModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-2xl">&times;</button>
                        </div>

                        <div className="grid grid-cols-2 gap-6 mb-8">
                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Ref:</span>
                                    <span className="font-semibold">{selectedBooking.booking_ref}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Date:</span>
                                    <span className="font-semibold">{formatDate(selectedBooking.scheduled_date)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Time:</span>
                                    <span className="font-semibold">{formatTime(selectedBooking.expected_arrival_time)}</span>
                                </div>
                            </div>
                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Dock:</span>
                                    <span className="font-semibold">{docks.find(d => d.id === selectedBooking.dock_id)?.dock_name}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Truck:</span>
                                    <span className="font-semibold">{selectedBooking.truck_license_plate} ({selectedBooking.truck_type})</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Driver Phone:</span>
                                    <span className="font-semibold">{selectedBooking.driver_phone || '-'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Duration:</span>
                                    <span className="font-semibold">
                                        {(() => {
                                            const d = selectedBooking.expected_unload_duration;
                                            if (typeof d === 'string') return d;
                                            if (typeof d === 'object') {
                                                const parts = [];
                                                if (d.hours) parts.push(`${d.hours} hr`);
                                                if (d.minutes) parts.push(`${d.minutes} mins`);
                                                return parts.join(' ') || '0 mins';
                                            }
                                            return 'N/A';
                                        })()}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Booking Items Table */}
                        <div className="mb-8">
                            <h3 className="font-semibold text-slate-700 mb-3">Attached Items</h3>
                            <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden max-h-48 overflow-y-auto">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-slate-100 text-slate-500 font-semibold">
                                        <tr>
                                            <th className="p-3">PO Number</th>
                                            <th className="p-3">Product</th>
                                            <th className="p-3">Qty</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {bookingItems.length === 0 ? (
                                            <tr><td colSpan={3} className="p-4 text-center text-slate-400">Loading items...</td></tr>
                                        ) : (
                                            bookingItems.map(item => (
                                                <tr key={item.id}>
                                                    <td className="p-3">{item.po_number}</td>
                                                    <td className="p-3">{item.product_name}</td>
                                                    <td className="p-3">{item.quantity}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Locked Badge */}
                        {selectedBooking.is_locked && (
                            <div className="bg-slate-100 text-slate-600 p-3 rounded-lg flex items-center gap-2 mb-4 border border-slate-200">
                                <div className="bg-green-500 text-white p-1 rounded-full"><div className="w-2 h-2 bg-white rounded-full"></div></div>
                                <span className="text-sm font-medium">Document Printed & Locked</span>
                            </div>
                        )}

                        {/* Validation: 4 PM Rule OR Same Day Rule */}
                        {(isPastCutOff(selectedBooking.scheduled_date) || (selectedBooking.scheduled_date <= new Date().toISOString().split('T')[0])) && user?.role !== 'admin' ? (
                            <div className="bg-amber-50 text-amber-700 p-4 rounded-xl text-sm mb-4 flex gap-2 items-start">
                                <AlertTriangle size={18} className="mt-0.5 flex-shrink-0" />
                                <div>
                                    <strong>Cannot Edit or Cancel</strong>
                                    <p className="mt-1">Changes must be made at least 1 day in advance and before 16:00.</p>
                                </div>
                            </div>
                        ) : selectedBooking.is_locked ? (
                            <div className="flex gap-3">
                                <button
                                    onClick={handlePrintClick}
                                    className="w-full py-3 bg-slate-800 text-white font-semibold rounded-xl hover:bg-slate-900 shadow-lg transition-all flex items-center justify-center gap-2"
                                >
                                    🖨️ Re-Print Document
                                </button>
                            </div>
                        ) : (
                            <>
                                <div className="flex gap-3">
                                    <button
                                        onClick={handleCancelBooking}
                                        disabled={submitting}
                                        className="flex-1 py-3 bg-red-50 text-red-600 font-semibold rounded-xl hover:bg-red-100 transition-colors flex items-center justify-center gap-2"
                                    >
                                        <Trash2 size={18} /> Cancel Booking
                                    </button>
                                    <button
                                        onClick={handleEditBooking}
                                        disabled={submitting}
                                        className="flex-1 py-3 bg-blue-50 text-blue-600 font-semibold rounded-xl hover:bg-blue-100 transition-colors flex items-center justify-center gap-2"
                                    >
                                        <Edit size={18} /> Edit
                                    </button>
                                </div>
                                <div className="mt-4">
                                    <button
                                        onClick={handlePrintClick}
                                        className="w-full py-3 bg-slate-800 text-white font-semibold rounded-xl hover:bg-slate-900 shadow-lg transition-all flex items-center justify-center gap-2"
                                    >
                                        🖨️ Print Document
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {isDeleteConfirmOpen && selectedBooking && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 m-4 animate-in zoom-in-95 duration-200">
                        <h2 className="text-xl font-bold text-red-600 mb-4">⚠️ Confirm Cancellation</h2>
                        <p className="text-slate-700 mb-6">
                            Are you sure you want to cancel booking <strong>{selectedBooking.booking_ref}</strong>?
                            <br /><br />
                            This action cannot be undone.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setIsDeleteConfirmOpen(false)}
                                className="flex-1 py-2 text-slate-600 font-semibold hover:bg-slate-100 rounded-lg transition-colors"
                            >
                                Keep Booking
                            </button>
                            <button
                                onClick={confirmCancelBooking}
                                disabled={submitting}
                                className="flex-1 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 shadow-lg transition-all"
                            >
                                {submitting ? 'Cancelling...' : 'Yes, Cancel'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Print Confirmation Modal */}
            {isPrintConfirmOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[70] animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 m-4 animate-in zoom-in-95 duration-200">
                        <h2 className="text-xl font-bold text-slate-800 mb-4">🖨️ Confirm Print</h2>
                        <div className="bg-amber-50 text-amber-800 p-4 rounded-xl mb-6 flex items-start gap-3">
                            <AlertTriangle className="flex-shrink-0 mt-1" />
                            <p className="text-sm leading-relaxed">
                                <strong>Warning:</strong> Printing this document will <u>lock</u> the booking.
                                <br /><br />
                                You will <strong>not be able to Edit or Cancel</strong> this booking after printing.
                                Ensure all details and items are correct before proceeding.
                            </p>
                        </div>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setIsPrintConfirmOpen(false)}
                                className="flex-1 py-3 text-slate-600 font-semibold hover:bg-slate-100 rounded-xl transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmPrint}
                                disabled={submitting}
                                className="flex-1 py-3 bg-slate-800 text-white font-semibold rounded-xl hover:bg-slate-900 shadow-lg transition-all"
                            >
                                {submitting ? 'Locking...' : 'Confirm & Print'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
