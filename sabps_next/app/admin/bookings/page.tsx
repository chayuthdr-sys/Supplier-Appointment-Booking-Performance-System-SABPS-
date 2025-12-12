'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { Search, Filter, Trash2, Edit, X, Save, Lock, Smartphone, FolderKanban } from 'lucide-react';

interface Booking {
    id: string;
    booking_ref: string;
    dock_id: number;
    dock_name?: string;
    expected_arrival_time: string;
    supplier_id: string;
    supplier_name?: string;
    truck_type: string;
    truck_license_plate: string;
    driver_phone?: string;
    status: string;
    scheduled_date: string;
    is_locked: boolean;
    item_count?: number;
    actual_in_time?: string;
    actual_out_time?: string;
    incident_type?: string;
}

interface Dock {
    id: number;
    dock_name: string;
}

export default function AdminBookingsPage() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();

    // Filters
    const [startDate, setStartDate] = useState('2024-01-01');
    const [endDate, setEndDate] = useState(() => {
        const d = new Date();
        d.setDate(d.getDate() + 365); // 1 year ahead
        return d.toISOString().split('T')[0];
    });
    const [statusFilter, setStatusFilter] = useState('all');
    const [dockFilter, setDockFilter] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');

    const [bookings, setBookings] = useState<Booking[]>([]);
    const [loading, setLoading] = useState(true);
    const [docks, setDocks] = useState<Dock[]>([]);

    // Edit/Delete State
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
    const [bookingToDelete, setBookingToDelete] = useState<Booking | null>(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingBooking, setEditingBooking] = useState<Booking | null>(null);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!authLoading && user?.role !== 'admin') {
            router.push('/login');
        } else if (user?.role === 'admin') {
            fetchDocks();
            fetchBookings();
        }
    }, [user, authLoading, startDate, endDate, statusFilter, dockFilter]); // Auto-refresh on filter change

    // Debounce Search
    useEffect(() => {
        const timer = setTimeout(() => {
            if (user?.role === 'admin') fetchBookings();
        }, 500);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    const fetchDocks = async () => {
        try {
            const res = await fetch('/api/docks');
            setDocks(await res.json());
        } catch (error) { console.error('Failed to fetch docks', error); }
    };

    const fetchBookings = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                startDate,
                endDate,
                status: statusFilter,
                dock: dockFilter,
                search: searchTerm
            });
            const res = await fetch(`/api/admin/bookings?${params}`);
            if (res.ok) {
                setBookings(await res.json());
            }
        } catch (error) {
            console.error('Failed to fetch bookings', error);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!bookingToDelete) return;
        setSubmitting(true);
        try {
            const res = await fetch(`/api/bookings/${bookingToDelete.id}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    'X-User-Role': user?.role || 'admin'
                },
                body: JSON.stringify({ user_role: user?.role || 'admin' })
            });
            if (res.ok) {
                setBookings(prev => prev.filter(b => b.id !== bookingToDelete.id));
                setIsDeleteConfirmOpen(false);
                setBookingToDelete(null);
            } else {
                alert('Failed to delete booking');
            }
        } catch (error) {
            alert('Error deleting booking');
        } finally {
            setSubmitting(false);
        }
    };

    // Update uses shared logic if possible, but here we just update basic fields
    // Re-using PUT /api/bookings/[id]
    const handleUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingBooking) return;
        setSubmitting(true);
        try {
            const payload = {
                dock_id: editingBooking.dock_id,
                scheduled_date: editingBooking.scheduled_date,
                expected_arrival_time: editingBooking.expected_arrival_time,
                truck_license_plate: editingBooking.truck_license_plate,
                driver_phone: editingBooking.driver_phone,
                truck_type: editingBooking.truck_type,
                status: editingBooking.status,
                user_role: user?.role || 'admin'
                // items? Ignoring item updates for this quick edit view
            };

            const res = await fetch(`/api/bookings/${editingBooking.id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'X-User-Role': user?.role || 'admin'
                },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                fetchBookings(); // Refresh list
                setIsEditModalOpen(false);
                setEditingBooking(null);
            } else {
                const err = await res.json();
                alert(`Update Failed: ${err.error}`);
            }
        } catch (error) {
            alert('Error updating booking');
        } finally {
            setSubmitting(false);
        }
    };

    // State for detailed items
    const [bookingDetails, setBookingDetails] = useState<any>(null);
    const [detailsLoading, setDetailsLoading] = useState(false);

    const openEdit = async (booking: Booking) => {
        setEditingBooking({ ...booking });
        setIsEditModalOpen(true);

        // Fetch full details
        setDetailsLoading(true);
        try {
            const res = await fetch(`/api/bookings/${booking.id}`);
            if (res.ok) {
                const data = await res.json();
                setBookingDetails(data);

                // Sync latest data to editing form (Status, Times, Phone, etc.)
                setEditingBooking(prev => {
                    if (!prev) return null;
                    return {
                        ...prev,
                        driver_phone: data.driver_phone || prev.driver_phone,
                        status: data.status, // Ensure status is up-to-date
                        actual_in_time: data.actual_in_time,
                        actual_out_time: data.actual_out_time,
                        incident_type: data.incident_type
                    };
                });
            }
        } catch (err) {
            console.error(err);
        } finally {
            setDetailsLoading(false);
        }
    };

    // Refs for Date Pickers
    const startDateRef = React.useRef<HTMLInputElement>(null);
    const endDateRef = React.useRef<HTMLInputElement>(null);

    return (
        <div className="flex flex-col h-full bg-fuji-bg">
            <header className="mb-6 flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-fuji-blue flex items-center gap-2">
                        <div className="p-2 bg-white rounded-lg shadow-sm border border-slate-200">
                            <FolderKanban size={24} className="text-fuji-red" />
                        </div>
                        Booking Management
                    </h1>
                    <p className="text-slate-500 text-sm mt-1 ml-14">Manage, Edit, and Verified bookings</p>
                </div>
                <button
                    onClick={() => fetchBookings()}
                    className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-fuji-blue font-bold hover:bg-slate-50 hover:border-fuji-blue transition-all shadow-sm"
                >
                    <Search size={16} /> Refresh List
                </button>
            </header>

            {/* Filters */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6 flex flex-wrap gap-4 items-end">
                <div
                    className="relative group cursor-pointer"
                    onClick={() => startDateRef.current?.showPicker()}
                >
                    <label className="block text-xs font-semibold text-slate-500 mb-1 cursor-pointer">Start Date</label>
                    <div className="relative">
                        <input
                            type="text"
                            readOnly
                            value={startDate ? new Date(startDate).toLocaleDateString('en-GB') : ''}
                            className="w-full p-2 pl-9 border rounded-lg text-sm bg-white font-medium text-slate-700 cursor-pointer caret-transparent focus:ring-2 focus:ring-blue-100"
                            placeholder="dd/mm/yyyy"
                        />
                        <div className="absolute left-2.5 top-2.5 text-slate-400 pointer-events-none">
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2" /><line x1="16" x2="16" y1="2" y2="6" /><line x1="8" x2="8" y1="2" y2="6" /><line x1="3" x2="21" y1="10" y2="10" /></svg>
                        </div>
                    </div>
                    {/* Hidden Date Input acting as the Picker Trigger */}
                    <input
                        ref={startDateRef}
                        type="date"
                        value={startDate}
                        onChange={e => setStartDate(e.target.value)}
                        className="opacity-0 w-[1px] h-[1px] absolute bottom-0 left-0 -z-10"
                        tabIndex={-1}
                    />
                </div>

                <div
                    className="relative group cursor-pointer"
                    onClick={() => endDateRef.current?.showPicker()}
                >
                    <label className="block text-xs font-semibold text-slate-500 mb-1 cursor-pointer">End Date</label>
                    <div className="relative">
                        <input
                            type="text"
                            readOnly
                            value={endDate ? new Date(endDate).toLocaleDateString('en-GB') : ''}
                            className="w-full p-2 pl-9 border rounded-lg text-sm bg-white font-medium text-slate-700 cursor-pointer caret-transparent focus:ring-2 focus:ring-blue-100"
                            placeholder="dd/mm/yyyy"
                        />
                        <div className="absolute left-2.5 top-2.5 text-slate-400 pointer-events-none">
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2" /><line x1="16" x2="16" y1="2" y2="6" /><line x1="8" x2="8" y1="2" y2="6" /><line x1="3" x2="21" y1="10" y2="10" /></svg>
                        </div>
                    </div>
                    {/* Hidden Date Input acting as the Picker Trigger */}
                    <input
                        ref={endDateRef}
                        type="date"
                        value={endDate}
                        onChange={e => setEndDate(e.target.value)}
                        className="opacity-0 w-[1px] h-[1px] absolute bottom-0 left-0 -z-10"
                        tabIndex={-1}
                    />
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">Status</label>
                    <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="p-2 border rounded-lg text-sm min-w-[120px]">
                        <option value="all">All Status</option>
                        <option value="booked">Booked</option>
                        <option value="arrived">Arrived</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">Dock</label>
                    <select value={dockFilter} onChange={e => setDockFilter(e.target.value)} className="p-2 border rounded-lg text-sm min-w-[150px]">
                        <option value="all">All Docks</option>
                        {docks.map(d => (
                            <option key={d.id} value={d.id}>{d.dock_name}</option>
                        ))}
                    </select>
                </div>
                <div className="flex-1 min-w-[200px]">
                    <label className="block text-xs font-semibold text-slate-500 mb-1">Search</label>
                    <div className="relative">
                        <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Data search (Ref, Supplier)..."
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="w-full pl-9 p-2 border rounded-lg text-sm"
                        />
                    </div>
                </div>
            </div>

            {/* Data Grid */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex-1 flex flex-col">
                <div className="overflow-auto flex-1">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200 sticky top-0 z-10">
                            <tr>
                                <th className="p-4">Date / Time</th>
                                <th className="p-4">Ref / Supplier</th>
                                <th className="p-4">Dock / Truck</th>
                                <th className="p-4">Actuals (In/Out)</th>
                                <th className="p-4">Status</th>
                                <th className="p-4 text-center">Locked</th>
                                <th className="p-4 text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan={7} className="p-8 text-center text-slate-400">Loading bookings...</td></tr>
                            ) : bookings.length === 0 ? (
                                <tr><td colSpan={7} className="p-8 text-center text-slate-400">No bookings found for this filter.</td></tr>
                            ) : (
                                bookings.map(booking => (
                                    <tr key={booking.id} className={`hover:bg-slate-50 transition-colors ${booking.incident_type ? 'bg-red-50 hover:bg-red-100' : ''}`}>
                                        <td className="p-4">
                                            <div className="font-medium text-slate-800">{new Date(booking.scheduled_date).toLocaleDateString('en-GB')}</div>
                                            <div className="text-slate-500 text-xs">{booking.expected_arrival_time.slice(0, 5)}</div>
                                        </td>
                                        <td className="p-4">
                                            <div className="font-mono font-medium text-blue-600">{booking.booking_ref}</div>
                                            <div className="text-sm text-slate-700 font-semibold">{booking.supplier_name || <span className="text-slate-400 italic">No Name</span>}</div>
                                        </td>
                                        <td className="p-4">
                                            <div className="text-slate-600 font-medium">{booking.dock_name}</div>
                                            <div className="text-xs text-slate-500">{booking.truck_type} - <span className="uppercase">{booking.truck_license_plate}</span></div>
                                            {booking.driver_phone && <div className="text-xs text-slate-400 mt-1">📞 {booking.driver_phone}</div>}
                                        </td>
                                        <td className="p-4">
                                            {booking.actual_in_time ? (
                                                <div className="text-xs">
                                                    <div className="text-green-700 flex flex-col gap-0.5">
                                                        <span className="font-bold">In:</span>
                                                        <span className="font-mono">{new Date(booking.actual_in_time).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                                                    </div>
                                                    {booking.actual_out_time && (
                                                        <div className="text-slate-500 flex flex-col gap-0.5 mt-1">
                                                            <span className="font-bold">Out:</span>
                                                            <span className="font-mono">{new Date(booking.actual_out_time).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                                                        </div>
                                                    )}
                                                    {booking.arrival_status && booking.arrival_status !== 'On Time' && (
                                                        <div className={`mt-1 text-xs px-1 rounded inline-block font-bold ${booking.arrival_status.includes('Late') ? 'bg-amber-100 text-amber-700' :
                                                                booking.arrival_status.includes('Wrong') ? 'bg-purple-100 text-purple-700' :
                                                                    'bg-blue-100 text-blue-700'
                                                            }`}>
                                                            {booking.arrival_status}
                                                        </div>
                                                    )}
                                                    {booking.incident_type && <span className="bg-red-100 text-red-600 px-1 rounded mt-1 ml-1 inline-block font-bold">{booking.incident_type}</span>}
                                                </div>
                                            ) : (
                                                <span className="text-slate-300 text-xs">-</span>
                                            )}
                                        </td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded-full text-xs font-bold uppercase ${booking.status === 'arrived' ? 'bg-green-100 text-green-700' :
                                                booking.status === 'booked' ? 'bg-blue-100 text-blue-700' :
                                                    booking.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                                                        'bg-slate-100 text-slate-500'
                                                }`}>
                                                {booking.status}
                                            </span>
                                        </td>
                                        <td className="p-4 text-center">
                                            {booking.is_locked ? <Lock size={16} className="text-amber-500 mx-auto" /> : <span className="text-slate-200">-</span>}
                                        </td>
                                        <td className="p-4 text-center">
                                            <div className="flex justify-center gap-2">
                                                <button
                                                    onClick={() => openEdit(booking)}
                                                    className={`p-2 rounded-lg hover:bg-blue-50 text-blue-600 transition-colors`}
                                                    title="Edit"
                                                >
                                                    <Edit size={18} />
                                                </button>
                                                <button
                                                    onClick={() => { setBookingToDelete(booking); setIsDeleteConfirmOpen(true); }}
                                                    className="p-2 rounded-lg hover:bg-red-50 text-red-600 transition-colors"
                                                    title="Delete"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                <div className="p-4 border-t border-slate-200 bg-slate-50 text-xs text-slate-500 text-right">
                    Showing {bookings.length} records
                </div>
            </div>

            {/* Edit Modal */}
            {isEditModalOpen && editingBooking && (
                <div className="fixed inset-0 bg-fuji-charcoal/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in">
                    <form onSubmit={handleUpdate} className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 m-4 animate-in zoom-in-95 border-t-4 border-fuji-red">
                        <h2 className="text-xl font-bold text-fuji-charcoal mb-6 flex items-center gap-2 pb-4 border-b border-slate-100">
                            <Edit size={20} className="text-fuji-red" /> Edit Booking
                        </h2>

                        {editingBooking.is_locked && (
                            <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex gap-2 items-start text-amber-800 text-sm">
                                <Lock size={16} className="mt-0.5 shrink-0" />
                                <div>
                                    <span className="font-bold">Warning: Locked Booking</span>
                                    <p className="text-xs mt-1 text-amber-700">
                                        This booking has been printed. Editing it may cause discrepancies with the physical document.
                                    </p>
                                </div>
                            </div>
                        )}

                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 mb-1">Date</label>
                                    <input
                                        type="date"
                                        value={editingBooking.scheduled_date.split('T')[0]}
                                        onChange={e => setEditingBooking({ ...editingBooking, scheduled_date: e.target.value })}
                                        className="w-full p-2 border rounded-lg"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 mb-1">Time</label>
                                    <input
                                        type="time"
                                        value={editingBooking.expected_arrival_time}
                                        onChange={e => setEditingBooking({ ...editingBooking, expected_arrival_time: e.target.value })}
                                        className="w-full p-2 border rounded-lg"
                                        required
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 mb-1">Dock</label>
                                <select
                                    value={editingBooking.dock_id}
                                    onChange={e => setEditingBooking({ ...editingBooking, dock_id: parseInt(e.target.value) })}
                                    className="w-full p-2 border rounded-lg"
                                >
                                    {docks.map(d => <option key={d.id} value={d.id}>{d.dock_name}</option>)}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 mb-1">License Plate</label>
                                <input
                                    type="text"
                                    value={editingBooking.truck_license_plate}
                                    onChange={e => setEditingBooking({ ...editingBooking, truck_license_plate: e.target.value })}
                                    className="w-full p-2 border rounded-lg uppercase"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 mb-1">Driver Phone</label>
                                <input
                                    type="tel"
                                    value={editingBooking.driver_phone || ''}
                                    onChange={e => setEditingBooking({ ...editingBooking, driver_phone: e.target.value })}
                                    className="w-full p-2 border rounded-lg"
                                    placeholder="08x-xxx-xxxx"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 mb-1">Status</label>
                                <select
                                    value={editingBooking.status}
                                    onChange={e => setEditingBooking({ ...editingBooking, status: e.target.value })}
                                    className="w-full p-2 border rounded-lg"
                                >
                                    <option value="booked">Booked</option>
                                    <option value="arrived">Arrived</option>
                                    <option value="completed">Completed</option>
                                    <option value="cancelled">Cancelled</option>
                                </select>
                            </div>
                        </div>

                        {/* Actuals & Items Section */}
                        <div className="mt-6 pt-4 border-t border-slate-100">
                            <h3 className="text-sm font-bold text-slate-700 mb-3">Actuals, Items & Exceptions</h3>
                            {detailsLoading ? (
                                <div className="text-center py-4 text-xs text-slate-400">Loading details...</div>
                            ) : bookingDetails ? (
                                <div className="space-y-4">
                                    {/* Timestamps */}
                                    <div className="grid grid-cols-2 gap-2 text-xs">
                                        <div className="p-2 bg-slate-50 rounded">
                                            <span className="block text-slate-400">Actual In</span>
                                            <span className="font-mono font-bold text-slate-700">
                                                {bookingDetails.actual_in_time
                                                    ? new Date(bookingDetails.actual_in_time).toLocaleString('en-GB')
                                                    : '-'}
                                            </span>
                                        </div>
                                        <div className="p-2 bg-slate-50 rounded">
                                            <span className="block text-slate-400">Actual Out</span>
                                            <span className="font-mono font-bold text-slate-700">
                                                {bookingDetails.actual_out_time
                                                    ? new Date(bookingDetails.actual_out_time).toLocaleString('en-GB')
                                                    : '-'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Exception Details */}
                                    {(bookingDetails.incident_type || bookingDetails.incident_reason) && (
                                        <div className="p-3 bg-red-50 border border-red-100 rounded-lg text-xs">
                                            <div className="font-bold text-red-700 mb-1">Exception: {bookingDetails.incident_type || 'Unspecified'}</div>
                                            <div className="text-red-600">{bookingDetails.incident_reason || 'No reason provided'}</div>
                                        </div>
                                    )}

                                    {/* Items Table */}
                                    {bookingDetails.items && bookingDetails.items.length > 0 ? (
                                        <div className="border rounded-lg overflow-hidden">
                                            <table className="w-full text-xs text-left">
                                                <thead className="bg-slate-50 text-slate-500">
                                                    <tr>
                                                        <th className="p-2">Part</th>
                                                        <th className="p-2 text-right">Plan</th>
                                                        <th className="p-2 text-right">Actual</th>
                                                        <th className="p-2">Unit</th>
                                                        <th className="p-2">Remark</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {bookingDetails.items.map((item: any) => (
                                                        <tr key={item.id}>
                                                            <td className="p-2">
                                                                <div className="font-medium">{item.part_number}</div>
                                                                <div className="text-slate-400 text-[10px]">{item.part_name}</div>
                                                            </td>
                                                            <td className="p-2 text-right">{item.planned_qty}</td>
                                                            <td className="p-2 text-right font-bold text-blue-600">
                                                                {item.actual_qty ?? '-'}
                                                            </td>
                                                            <td className="p-2">{item.unit}</td>
                                                            <td className="p-2 text-slate-500 italic">
                                                                {item.actual_remark || '-'}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <div className="text-xs text-slate-400 italic">No items found.</div>
                                    )}
                                </div>
                            ) : (
                                <div className="text-xs text-red-400">Failed to load details.</div>
                            )}
                        </div>

                        <div className="flex gap-3 mt-6 pt-4 border-t border-slate-100">
                            <button type="button" onClick={() => setIsEditModalOpen(false)} className="flex-1 py-2.5 text-fuji-grey hover:bg-slate-50 rounded font-bold border border-slate-200 transition-colors uppercase tracking-wider text-sm">Cancel</button>
                            <button type="submit" disabled={submitting} className="flex-1 py-2.5 bg-fuji-red text-white rounded font-bold hover:bg-red-700 shadow-md uppercase tracking-wider text-sm transition-transform active:scale-95">
                                {submitting ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Delete Confirm */}
            {isDeleteConfirmOpen && bookingToDelete && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 m-4 animate-in zoom-in-95">
                        <h2 className="text-xl font-bold text-red-600 mb-4">Delete Booking?</h2>
                        <p className="text-slate-600 mb-6">
                            Are you sure you want to delete <strong>{bookingToDelete.booking_ref}</strong>?
                            <br />This action cannot be undone.
                        </p>
                        <div className="flex gap-3">
                            <button onClick={() => setIsDeleteConfirmOpen(false)} className="flex-1 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-semibold">Cancel</button>
                            <button onClick={handleDelete} disabled={submitting} className="flex-1 py-2 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 shadow-md">
                                {submitting ? 'Deleting...' : 'Delete Forever'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
