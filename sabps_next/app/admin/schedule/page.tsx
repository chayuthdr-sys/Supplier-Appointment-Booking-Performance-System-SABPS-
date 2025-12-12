'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Truck, Calendar, Clock, Package, AlertTriangle, X, Edit, Trash2, Save, Camera, Zap, Flame, CalendarClock } from 'lucide-react';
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
    supplier_name?: string; // JOINed field
    truck_type: string;
    is_urgent: boolean;
    truck_license_plate: string;
    driver_phone?: string; // New Field
    status: string;
    scheduled_date: string;
    items?: { id: number, product_name: string }[]; // Updated structure
    item_ids?: number[]; // Legacy/Form use
}

interface Supplier {
    id: string;
    name: string;
}

interface Item {
    id: number;
    po_number: string;
    product_name: string;
    quantity: number;
    supplier_id: string;
    supplier_name?: string;
}

interface TruckStandard {
    truck_type: string;
    min_duration_minutes: number;
    max_duration_minutes: number;
}

// --- Constants ---
const START_HOUR = 8; // 08:00
const END_HOUR = 18;  // 18:00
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

export default function AdminSchedulePage() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();

    // Refs for Scroll Sync
    const headerRef = useRef<HTMLDivElement>(null);
    const bodyRef = useRef<HTMLDivElement>(null);

    // State
    const [currentDate, setCurrentDate] = useState(new Date().toISOString().split('T')[0]);
    const [docks, setDocks] = useState<Dock[]>([]);
    const [bookings, setBookings] = useState<Booking[]>([]);
    const [draftItems, setDraftItems] = useState<Item[]>([]);
    const [suppliers, setSuppliers] = useState<Supplier[]>([]); // New state
    const [truckStandards, setTruckStandards] = useState<TruckStandard[]>([]);

    // Modal State
    const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
    const [isManageModalOpen, setIsManageModalOpen] = useState(false);
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
    const [selectedSlot, setSelectedSlot] = useState<{ dockId: number, time: string } | null>(null);
    const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
    const [selectedSupplierId, setSelectedSupplierId] = useState<string>(''); // New state for Create mode
    const [isUrgentMode, setIsUrgentMode] = useState(false);
    const [isEditing, setIsEditing] = useState(false);

    const [bookingForm, setBookingForm] = useState({
        item_ids: [] as number[],
        truck_license_plate: '',
        driver_phone: '',
        truck_type: '4W',
        is_urgent: false,
        duration_minutes: 30,
        dock_id: 0,
        expected_arrival_time: ''
    });
    const [submitting, setSubmitting] = useState(false);

    // --- Effects ---
    useEffect(() => {
        if (!authLoading && user?.role !== 'admin') {
            router.push('/login');
            return;
        }
        if (user?.role === 'admin') {
            fetchDocks();
            fetchTruckStandards();
            fetchDraftItems();
            fetchSuppliers();
        }
    }, [user, authLoading]);

    // ...

    const fetchSuppliers = async () => {
        try {
            const res = await fetch('/api/admin/suppliers');
            setSuppliers(await res.json());
        } catch (error) { console.error('Failed to fetch suppliers', error); }
    };

    useEffect(() => {
        if (user?.role === 'admin') {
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
            setDocks(await res.json());
        } catch (error) { console.error('Failed to fetch docks', error); }
    };

    const fetchBookings = async () => {
        try {
            const res = await fetch(`/api/bookings?date=${currentDate}`);
            const data = await res.json();
            if (Array.isArray(data)) {
                setBookings(data);
            } else {
                console.error('Fetch bookings returned non-array:', data);
                setBookings([]);
            }
        } catch (error) {
            console.error('Failed to fetch bookings', error);
            setBookings([]);
        }
    };

    const fetchTruckStandards = async () => {
        try {
            const res = await fetch('/api/truck-standards');
            setTruckStandards(await res.json());
        } catch (error) { console.error('Failed to fetch truck standards', error); }
    };

    const fetchDraftItems = async () => {
        try {
            // Admin fetches ALL draft items (no supplier_id filter)
            const res = await fetch('/api/items?status=DRAFT');
            setDraftItems(await res.json());
        } catch (error) { console.error('Failed to fetch draft items', error); }
    };

    // --- Helpers ---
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
        if (!durationInterval) return 2; // Default if missing
        if (typeof durationInterval === 'string') {
            const match = durationInterval.match(/(\d+)\s*minutes?/);
            if (match && match[1]) {
                return parseInt(match[1]) / SLOT_DURATION;
            }
        }
        if (typeof durationInterval === 'object') {
            if (durationInterval.minutes) return durationInterval.minutes / SLOT_DURATION;
            if (durationInterval.hours) return (durationInterval.hours * 60) / SLOT_DURATION;
        }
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

    // --- Handlers ---
    const handleCellClick = (dockId: number, timeLabel: string) => {
        const slotIndex = getSlotIndex(timeLabel);
        if (isSlotOccupied(dockId, slotIndex)) return;

        // Admin: No blocking logic

        setSelectedSlot({ dockId, time: timeLabel });
        setIsEditing(false);
        setSelectedSupplierId(''); // Reset for new booking

        const defaultTruck = '4W';
        const standard = truckStandards.find(s => s.truck_type === defaultTruck);
        const minDuration = standard ? standard.min_duration_minutes : 30;

        setBookingForm({
            item_ids: [],
            truck_license_plate: '',
            driver_phone: '',
            truck_type: defaultTruck,
            is_urgent: isUrgentMode,
            duration_minutes: minDuration,
            dock_id: dockId,
            expected_arrival_time: timeLabel
        });
        setIsBookingModalOpen(true);
    };

    const handleBookingClick = (booking: Booking) => {
        // Admin can manage ALL bookings
        setSelectedBooking(booking);
        setIsManageModalOpen(true);
    };

    const handleEditBooking = async () => {
        if (!selectedBooking) return;

        let duration = 30;
        if (typeof selectedBooking.expected_unload_duration === 'string') {
            const match = selectedBooking.expected_unload_duration.match(/(\d+)/);
            if (match) duration = parseInt(match[1]);
        } else if (typeof selectedBooking.expected_unload_duration === 'object') {
            duration = (selectedBooking.expected_unload_duration.minutes || 0) + (selectedBooking.expected_unload_duration.hours || 0) * 60;
        }

        // Fetch items attached to this booking
        try {
            const res = await fetch(`/api/items?booking_id=${selectedBooking.id}`);
            const attachedItems = await res.json();

            // Merge with existing draft items to ensure they show up in the list
            // We need to avoid duplicates if for some reason an item is in both lists (unlikely but possible if logic is weird)
            setDraftItems(prev => {
                const newItems = [...prev];
                attachedItems.forEach((item: Item) => {
                    if (!newItems.find(i => i.id === item.id)) {
                        newItems.push(item);
                    }
                });
                return newItems;
            });

            // Extract IDs from attached items if not already in booking object (though booking object usually has them)
            // But relying on API fetch is safer for current state
            const attachedIds = attachedItems.map((i: Item) => i.id);

            setBookingForm({
                item_ids: attachedIds, // Use fresh IDs from API
                truck_license_plate: selectedBooking.truck_license_plate,
                driver_phone: selectedBooking.driver_phone || '',
                truck_type: selectedBooking.truck_type,
                is_urgent: selectedBooking.is_urgent,
                duration_minutes: duration,
                dock_id: selectedBooking.dock_id,
                expected_arrival_time: selectedBooking.expected_arrival_time
            });

        } catch (error) {
            console.error('Failed to fetch booking items', error);
            // Fallback to existing data
            setBookingForm({
                item_ids: selectedBooking.item_ids || [],
                truck_license_plate: selectedBooking.truck_license_plate,
                driver_phone: selectedBooking.driver_phone || '',
                truck_type: selectedBooking.truck_type,
                is_urgent: selectedBooking.is_urgent,
                duration_minutes: duration,
                dock_id: selectedBooking.dock_id,
                expected_arrival_time: selectedBooking.expected_arrival_time
            });
        }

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

        // Admin Bypass Overlap Check? Maybe warn but allow?
        // Request says "Admin must be able to Edit... Bypass the '4 PM Cut-off' rule".
        // It doesn't explicitly say bypass overlap, but usually Admin has super powers.
        // However, physical overlap is impossible. Let's keep overlap check but maybe allow override?
        // For now, keep overlap check to prevent data corruption, but Admin can move things around.

        const ignoreId = isEditing && selectedBooking ? selectedBooking.id : undefined;
        // Use form values for check since Admin can change dock/time
        if (checkOverlap(bookingForm.dock_id, bookingForm.expected_arrival_time, bookingForm.duration_minutes, ignoreId)) {
            if (!confirm('Warning: This booking overlaps with another. Continue anyway?')) {
                return;
            }
        }

        setSubmitting(true);
        try {
            if (isEditing && selectedBooking) {
                // UPDATE (PUT)
                const payload = {
                    truck_license_plate: bookingForm.truck_license_plate,
                    driver_phone: bookingForm.driver_phone,
                    truck_type: bookingForm.truck_type,
                    is_urgent: bookingForm.is_urgent,
                    dock_id: bookingForm.dock_id,
                    expected_arrival_time: bookingForm.expected_arrival_time,
                    expected_unload_duration: bookingForm.duration_minutes,
                    item_ids: bookingForm.item_ids, // Include items
                    user_role: user?.role || 'admin'
                };

                const res = await fetch(`/api/bookings/${selectedBooking.id}`, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-User-Role': user?.role || 'admin'
                    },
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
                // CREATE (POST) - Admin creating booking
                // Admin might want to create booking for a supplier? 
                // For now, let's assume Admin creates for themselves or generic.
                // The prompt didn't specify "Book on behalf of".
                // We'll use Admin's ID or a dummy supplier ID if needed.
                // But wait, bookings table requires supplier_id.
                // If Admin creates, what supplier_id to use?
                // Maybe we should have a supplier selector? 
                // The prompt says "Admin must be able to Edit or Cancel/Delete ANY booking".
                // It didn't explicitly say "Create". But "Booking Slot Time Page" implies booking.
                // Let's use the current user's supplier_id (which might be null for admin).
                // If null, maybe we need to pick one?
                // For MVP, let's assume Admin just manages existing ones or creates "Admin" bookings.

                // Determine Supplier ID logic:
                // If creating, user MUST have selected a supplier (unless logic changes)
                // But we fallback to item's supplier or admin placeholder if really needed
                let targetSupplierId = selectedSupplierId;

                if (!targetSupplierId && bookingForm.item_ids.length > 0) {
                    const firstItem = draftItems.find(i => i.id === bookingForm.item_ids[0]);
                    if (firstItem) targetSupplierId = firstItem.supplier_id;
                }

                if (!targetSupplierId) {
                    alert('Please select a Supplier first.');
                    setSubmitting(false);
                    return;
                }

                const payload = {
                    supplier_id: targetSupplierId,
                    scheduled_date: currentDate,
                    expected_arrival_time: bookingForm.expected_arrival_time,
                    item_ids: bookingForm.item_ids,
                    truck_license_plate: bookingForm.truck_license_plate,
                    driver_phone: bookingForm.driver_phone,
                    truck_type: bookingForm.truck_type,
                    is_urgent: bookingForm.is_urgent,
                    dock_id: bookingForm.dock_id,
                    expected_unload_duration: `${bookingForm.duration_minutes} minutes`,
                    user_role: user?.role || 'admin'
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
            console.log(`[DELETE Request] URL: /api/bookings/${selectedBooking.id}`);
            const res = await fetch(`/api/bookings/${selectedBooking.id}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    'X-User-Role': user?.role || 'admin'
                },
                body: JSON.stringify({ user_role: user?.role || 'admin' })
            });

            console.log(`[DELETE Response] Status: ${res.status}`);
            const result = await res.json();
            console.log(`[DELETE Response] Body:`, result);

            if (res.ok) {
                alert('Booking Cancelled Successfully');
                setIsDeleteConfirmOpen(false);
                setIsManageModalOpen(false);
                fetchBookings();
            } else {
                console.error('Delete failed:', result);
                alert(`Error Deleting Booking:\nStatus: ${res.status}\nMessage: ${result.error || 'Unknown error'}`);
            }
        } catch (error) {
            console.error('Cancel failed exception:', error);
            alert(`Delete Exception: ${error}`);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="flex flex-col h-screen bg-slate-50">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 px-6 py-3 flex justify-between items-center shadow-sm z-20">
                <div className="flex items-center gap-4">
                    <h1 className="text-lg font-bold text-fuji-blue flex items-center gap-2">
                        <CalendarClock size={20} className="text-fuji-red" /> Admin Schedule Control
                    </h1>
                </div>

                <div className="flex items-center gap-4 bg-slate-100 p-1 rounded-lg">
                    <button onClick={() => handleDateChange(-1)} className="p-2 hover:bg-white rounded-md transition-all shadow-sm"><ChevronLeft size={18} /></button>
                    <div className="px-4 font-semibold text-base min-w-[150px] text-center">
                        {new Date(currentDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </div>
                    <button onClick={() => handleDateChange(1)} className="p-2 hover:bg-white rounded-md transition-all shadow-sm"><ChevronRight size={18} /></button>
                    <button onClick={() => setCurrentDate(new Date().toISOString().split('T')[0])} className="px-3 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded-md">Today</button>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setIsUrgentMode(!isUrgentMode)}
                        className={`px-3 py-1 text-xs font-bold rounded-md transition-colors flex items-center gap-1 ${isUrgentMode ? 'bg-fuji-red text-white shadow-lg animate-pulse' : 'bg-red-50 text-fuji-red hover:bg-red-100'}`}
                    >
                        {isUrgentMode ? <><Flame size={14} /> Urgent Mode ON</> : <><Zap size={14} /> Request Urgent Booking</>}
                    </button>
                </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 overflow-hidden flex flex-col p-4">
                <div className="bg-white border border-slate-200 rounded-xl shadow-sm flex-1 flex flex-col overflow-hidden">

                    {/* Timeline Header */}
                    <div className="flex border-b border-slate-200 bg-slate-50">
                        <div className="w-48 flex-shrink-0 p-3 font-bold text-slate-700 border-r border-slate-200 sticky left-0 bg-slate-50 z-10 text-sm">
                            Docks / Time
                        </div>
                        <div
                            className="flex-1 overflow-x-auto hide-scrollbar [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']"
                            ref={headerRef}
                        >
                            <div className="flex" style={{ width: `${TOTAL_SLOTS * 80}px` }}>
                                {TIME_LABELS.slice(0, -1).map((time, i) => (
                                    <div key={i} className="w-[80px] flex-shrink-0 py-2 flex items-center justify-center text-[10px] font-semibold text-slate-500 border-r border-slate-100">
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
                                <div className="w-48 flex-shrink-0 p-3 font-medium text-slate-700 border-r border-slate-200 sticky left-0 bg-white group-hover:bg-slate-50/50 z-10 flex items-center justify-between text-sm">
                                    <span>{dock.dock_name}</span>
                                    {/* Slot count hidden as requested */}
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

                                        return (
                                            <div
                                                key={booking.id}
                                                onClick={(e) => { e.stopPropagation(); handleBookingClick(booking); }}
                                                className="absolute top-1 bottom-1 rounded-md shadow-sm border flex flex-col items-center justify-center text-[10px] font-medium transition-all hover:scale-[1.02] hover:shadow-md z-0 bg-purple-100 border-purple-300 text-purple-700 cursor-pointer overflow-hidden p-1 leading-tight text-center"
                                                style={{
                                                    left: `${startSlot * 80}px`,
                                                    width: `${duration * 80 - 4}px`
                                                }}
                                                title={`Supplier: ${booking.supplier_name || 'N/A'}\nProducts: ${booking.items?.map(i => i.product_name).join(', ') || 'No Items'}\nRef: ${booking.booking_ref}`}
                                            >
                                                <div className="font-bold truncate w-full">{booking.supplier_name || booking.booking_ref}</div>
                                                <div className="truncate w-full opacity-75">{booking.items?.[0]?.product_name || 'No Items'} {booking.items && booking.items.length > 1 ? `+${booking.items.length - 1}` : ''}</div>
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
                            <h2 className="text-xl font-bold text-fuji-charcoal flex items-center gap-2">
                                {isEditing ? <><Edit size={20} className="text-fuji-red" /> Edit Booking (Admin)</> : <><Calendar size={20} className="text-fuji-blue" /> Create Booking (Admin)</>}
                            </h2>
                            <button onClick={() => setIsBookingModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-2xl">&times;</button>
                        </div>

                        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">

                            {/* Supplier Selection (Create Mode Only) */}
                            {!isEditing && (
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Select Supplier</label>
                                    <select
                                        className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                        value={selectedSupplierId}
                                        onChange={(e) => {
                                            setSelectedSupplierId(e.target.value);
                                            setBookingForm(prev => ({ ...prev, item_ids: [] })); // Reset items on supplier change
                                        }}
                                    >
                                        <option value="">-- Select Supplier --</option>
                                        {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                    </select>
                                </div>
                            )}

                            {/* Item Selection (Filtered by Supplier) */}
                            {(isEditing || selectedSupplierId) && (
                                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                                    <h3 className="font-semibold text-slate-700 mb-2">Select Items (Draft)</h3>
                                    {draftItems.filter(i => i.supplier_id === (isEditing ? selectedBooking?.supplier_id : selectedSupplierId)).length === 0 ? (
                                        <p className="text-sm text-slate-500 italic">No draft items available for this supplier.</p>
                                    ) : (
                                        <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
                                            {draftItems
                                                .filter(i => i.supplier_id === (isEditing ? selectedBooking?.supplier_id : selectedSupplierId))
                                                .map(item => (
                                                    <label key={item.id} className="flex items-center gap-3 p-2 bg-white rounded-lg border border-slate-200 cursor-pointer hover:border-blue-300 transition-colors">
                                                        <input
                                                            type="checkbox"
                                                            checked={bookingForm.item_ids.includes(item.id)}
                                                            onChange={(e) => {
                                                                const isChecked = e.target.checked;
                                                                setBookingForm(prev => {
                                                                    let newIds = [...prev.item_ids];
                                                                    if (isChecked) newIds.push(item.id);
                                                                    else newIds = newIds.filter(id => id !== item.id);
                                                                    return { ...prev, item_ids: newIds };
                                                                });
                                                            }}
                                                            className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                                                        />
                                                        <div className="flex-1 text-sm grid grid-cols-[1fr,auto] gap-2">
                                                            <div>
                                                                <div className="font-medium text-slate-800">{item.product_name}</div>
                                                                <div className="text-slate-500 text-xs">PO: {item.po_number}</div>
                                                            </div>
                                                            <div className="font-bold text-slate-700">x{item.quantity}</div>
                                                        </div>
                                                    </label>
                                                ))}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Admin Controls: Dock & Time */}
                            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Dock</label>
                                    <select
                                        className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                        value={bookingForm.dock_id}
                                        onChange={(e) => setBookingForm({ ...bookingForm, dock_id: parseInt(e.target.value) })}
                                    >
                                        {docks.map(d => <option key={d.id} value={d.id}>{d.dock_name}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">Arrival Time</label>
                                    <select
                                        className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                        value={bookingForm.expected_arrival_time}
                                        onChange={(e) => setBookingForm({ ...bookingForm, expected_arrival_time: e.target.value })}
                                    >
                                        {TIME_LABELS.slice(0, -1).map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold text-slate-700 mb-1">License Plate</label>
                                    <input
                                        type="text"
                                        className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                        value={bookingForm.truck_license_plate}
                                        onChange={(e) => setBookingForm({ ...bookingForm, truck_license_plate: e.target.value })}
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
                                            const standard = truckStandards.find(s => s.truck_type === newType);
                                            const newMin = standard ? standard.min_duration_minutes : 30;
                                            setBookingForm({ ...bookingForm, truck_type: newType, duration_minutes: newMin });
                                        }}
                                    >
                                        {truckStandards.map(t => <option key={t.truck_type} value={t.truck_type}>{t.truck_type}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-1">Duration</label>
                                <select
                                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={bookingForm.duration_minutes}
                                    onChange={(e) => setBookingForm({ ...bookingForm, duration_minutes: parseInt(e.target.value) })}
                                >
                                    {[30, 60, 90, 120, 150, 180].map(m => (
                                        <option key={m} value={m}>{m} minutes</option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    id="isUrgent"
                                    checked={bookingForm.is_urgent}
                                    onChange={(e) => setBookingForm({ ...bookingForm, is_urgent: e.target.checked })}
                                    className="w-4 h-4 text-red-600 rounded border-slate-300 focus:ring-red-500"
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
                                {submitting ? 'Processing...' : (isEditing ? 'Update Booking' : 'Create Booking')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Manage Modal */}
            {isManageModalOpen && selectedBooking && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 m-4 animate-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
                            <h2 className="text-xl font-bold text-slate-800">Manage Booking (Admin)</h2>
                            <button onClick={() => setIsManageModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-2xl">&times;</button>
                        </div>

                        <div className="space-y-4 mb-8">
                            <div className="flex justify-between">
                                <span className="text-slate-500">Supplier:</span>
                                <span className="font-semibold text-fuji-blue">{selectedBooking.supplier_name || selectedBooking.supplier_id}</span>
                            </div>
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
                            <div className="flex justify-between">
                                <span className="text-slate-500">Truck:</span>
                                <span className="font-semibold">{selectedBooking.truck_license_plate} ({selectedBooking.truck_type})</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">Driver Phone:</span>
                                <span className="font-semibold">{selectedBooking.driver_phone || '-'}</span>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={handleCancelBooking}
                                disabled={submitting}
                                className="flex-1 py-3 bg-red-50 text-red-600 font-semibold rounded-xl hover:bg-red-100 transition-colors flex items-center justify-center gap-2"
                            >
                                <Trash2 size={18} /> Delete
                            </button>
                            <button
                                onClick={handleEditBooking}
                                disabled={submitting}
                                className="flex-1 py-3 bg-blue-50 text-blue-600 font-semibold rounded-xl hover:bg-blue-100 transition-colors flex items-center justify-center gap-2"
                            >
                                <Edit size={18} /> Edit
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Delete Confirmation Modal */}
            {isDeleteConfirmOpen && selectedBooking && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 m-4 animate-in zoom-in-95 duration-200">
                        <h2 className="text-xl font-bold text-fuji-red mb-4 flex items-center gap-2"><AlertTriangle size={24} /> Confirm Cancellation</h2>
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
        </div>
    );
}
