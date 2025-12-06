'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface Item {
    id: number;
    po_number: string;
    product_name: string;
    quantity: number;
}

import { useAuth } from '@/context/AuthContext';

export default function BookingWizard() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();

    const [step, setStep] = useState(1);
    const [draftItems, setDraftItems] = useState<Item[]>([]);
    const [loading, setLoading] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        bookingDate: '',
        time: '',
        item_ids: [] as number[],
        truck_license_plate: '',
        truck_type: '4W',
        is_urgent: false
    });

    const [truckStandards, setTruckStandards] = useState<any[]>([]);

    useEffect(() => {
        if (!authLoading && !user) {
            router.push('/login');
            return;
        }
        if (user?.supplier_id) {
            fetchDrafts();
            fetchStandards();
        }
    }, [user, authLoading]);

    const fetchDrafts = async () => {
        try {
            const res = await fetch(`/api/items?supplier_id=${user.supplier_id}&status=DRAFT`);
            const data = await res.json();
            setDraftItems(data);
        } catch (error) {
            console.error('Failed to fetch draft items', error);
        }
    };

    const fetchStandards = async () => {
        try {
            const res = await fetch('/api/truck-standards');
            const data = await res.json();
            setTruckStandards(data);
        } catch (error) {
            console.error('Failed to fetch truck standards', error);
        }
    };

    const handleItemToggle = (itemId: number) => {
        setFormData(prev => {
            const current = prev.item_ids;
            if (current.includes(itemId)) {
                return { ...prev, item_ids: current.filter(id => id !== itemId) };
            } else {
                return { ...prev, item_ids: [...current, itemId] };
            }
        });
    };

    const handleSubmit = async () => {
        setLoading(true);
        try {
            // Find standard duration
            const standard = truckStandards.find(s => s.truck_type === formData.truck_type);
            const duration = standard ? standard.standard_duration : 30; // Default 30 if not found

            const payload = {
                booking_date: formData.bookingDate, // API expects booking_date
                time: formData.time,
                duration: duration, // Add duration
                item_ids: formData.item_ids,
                plate: formData.truck_license_plate, // API expects plate
                truck_type: formData.truck_type,
                is_urgent: formData.is_urgent,
                supplier_id: user.supplier_id
            };

            const res = await fetch('/api/bookings', { // Updated endpoint
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await res.json();

            if (res.ok) {
                alert(`Booking Successful! Ref: ${result.booking_ref}`);
                router.push('/supplier/items');
            } else {
                alert(`Error: ${result.error || result.message}`);
            }
        } catch (error) {
            console.error('Booking failed', error);
            alert('Booking failed. Check console.');
        } finally {
            setLoading(false);
        }
    };

    // --- Steps ---

    const renderStep1 = () => (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-slate-800">Select Date & Time</h2>
                <p className="text-slate-500">When will the truck arrive?</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700">Date</label>
                    <input
                        type="date"
                        required
                        className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                        value={formData.bookingDate}
                        onChange={(e) => setFormData({ ...formData, bookingDate: e.target.value })}
                    />
                </div>
                <div className="space-y-2">
                    <label className="block text-sm font-semibold text-slate-700">Time Slot</label>
                    <input
                        type="time"
                        required
                        className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                        value={formData.time}
                        onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                    />
                </div>
            </div>

            <div className="flex justify-end mt-8 pt-6 border-t border-slate-100">
                <button
                    onClick={() => setStep(2)}
                    disabled={!formData.bookingDate || !formData.time}
                    className="bg-blue-600 text-white px-8 py-3 rounded-xl hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 font-semibold transition-all shadow-lg shadow-blue-200"
                >
                    Next: Select Items &rarr;
                </button>
            </div>
        </div>
    );

    const renderStep2 = () => (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-slate-800">Select Items</h2>
                <p className="text-slate-500">Which items are on this truck?</p>
            </div>

            {draftItems.length === 0 ? (
                <div className="text-center p-12 bg-amber-50 text-amber-800 rounded-2xl border border-amber-100">
                    <p className="text-lg font-medium">No draft items found.</p>
                    <p className="text-sm mt-2">Please go back to Item Management and add items first.</p>
                </div>
            ) : (
                <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 text-slate-500 uppercase text-xs font-semibold">
                            <tr>
                                <th className="p-4 w-16 text-center">Select</th>
                                <th className="p-4">PO Number</th>
                                <th className="p-4">Product Name</th>
                                <th className="p-4">Qty</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {draftItems.map(item => {
                                const isSelected = formData.item_ids.includes(item.id);
                                return (
                                    <tr
                                        key={item.id}
                                        className={`cursor-pointer transition-colors ${isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'}`}
                                        onClick={() => handleItemToggle(item.id)}
                                    >
                                        <td className="p-4 text-center">
                                            <div className={`w-6 h-6 rounded-md border-2 flex items-center justify-center mx-auto transition-all ${isSelected ? 'bg-blue-600 border-blue-600' : 'border-slate-300 bg-white'}`}>
                                                {isSelected && <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>}
                                            </div>
                                        </td>
                                        <td className="p-4 font-medium text-slate-700">{item.po_number}</td>
                                        <td className="p-4 text-slate-600 font-medium">{item.product_name}</td>
                                        <td className="p-4 text-slate-700">{item.quantity}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            <div className="flex justify-between mt-8 pt-6 border-t border-slate-100">
                <button
                    onClick={() => setStep(1)}
                    className="text-slate-500 hover:text-slate-800 px-6 py-3 font-medium transition-colors"
                >
                    &larr; Back
                </button>
                <button
                    onClick={() => setStep(3)}
                    disabled={formData.item_ids.length === 0}
                    className="bg-blue-600 text-white px-8 py-3 rounded-xl hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 font-semibold transition-all shadow-lg shadow-blue-200"
                >
                    Next: Truck Info &rarr;
                </button>
            </div>
        </div>
    );

    const renderStep3 = () => (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-slate-800">Truck Details</h2>
                <p className="text-slate-500">Finalize your booking information.</p>
            </div>

            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 mb-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                        <label className="block text-sm font-semibold text-slate-700">License Plate</label>
                        <input
                            type="text"
                            required
                            placeholder="e.g. 70-1234"
                            className="w-full p-4 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                            value={formData.truck_license_plate}
                            onChange={(e) => setFormData({ ...formData, truck_license_plate: e.target.value })}
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="block text-sm font-semibold text-slate-700">Truck Type</label>
                        <div className="relative">
                            <select
                                className="w-full p-4 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all appearance-none"
                                value={formData.truck_type}
                                onChange={(e) => setFormData({ ...formData, truck_type: e.target.value })}
                            >
                                <option value="4W">4 Wheels</option>
                                <option value="6W">6 Wheels</option>
                                <option value="10W">10 Wheels</option>
                                <option value="18W">18 Wheels</option>
                            </select>
                            <div className="absolute inset-y-0 right-0 flex items-center px-4 pointer-events-none">
                                <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mt-6 flex items-center">
                    <label className="flex items-center cursor-pointer group">
                        <div className="relative">
                            <input
                                type="checkbox"
                                className="sr-only"
                                checked={formData.is_urgent}
                                onChange={(e) => setFormData({ ...formData, is_urgent: e.target.checked })}
                            />
                            <div className={`block w-14 h-8 rounded-full transition-colors ${formData.is_urgent ? 'bg-red-500' : 'bg-slate-200'}`}></div>
                            <div className={`absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${formData.is_urgent ? 'translate-x-6' : 'translate-x-0'}`}></div>
                        </div>
                        <span className="ml-3 text-sm font-medium text-slate-700 group-hover:text-slate-900">Urgent Booking (Priority Request)</span>
                    </label>
                </div>
            </div>

            <div className="bg-blue-50/50 p-6 rounded-2xl border border-blue-100 text-sm text-slate-600">
                <h3 className="font-semibold text-blue-900 mb-2">Booking Summary</h3>
                <div className="flex justify-between py-1 border-b border-blue-100/50">
                    <span>Date & Time:</span>
                    <span className="font-medium text-slate-800">{formData.bookingDate} @ {formData.time}</span>
                </div>
                <div className="flex justify-between py-1 pt-2">
                    <span>Items Selected:</span>
                    <span className="font-medium text-slate-800">{formData.item_ids.length} items</span>
                </div>
            </div>

            <div className="flex justify-between mt-8 pt-6 border-t border-slate-100">
                <button
                    onClick={() => setStep(2)}
                    className="text-slate-500 hover:text-slate-800 px-6 py-3 font-medium transition-colors"
                >
                    &larr; Back
                </button>
                <button
                    onClick={handleSubmit}
                    disabled={loading || !formData.truck_license_plate}
                    className="bg-green-600 text-white px-10 py-3 rounded-xl hover:bg-green-700 disabled:bg-slate-200 disabled:text-slate-400 font-bold transition-all shadow-lg shadow-green-200 transform hover:-translate-y-0.5"
                >
                    {loading ? 'Processing...' : 'CONFIRM BOOKING'}
                </button>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-slate-50 p-8 font-sans text-slate-900">
            <div className="max-w-3xl mx-auto bg-white rounded-3xl shadow-xl shadow-slate-200/50 p-10 border border-slate-100">
                <header className="mb-10 text-center">
                    <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">🗓️ New Booking</h1>
                    <p className="text-slate-500 mt-2">Schedule your delivery in 3 simple steps.</p>
                </header>

                {/* Progress Bar */}
                <div className="flex items-center mb-12 relative">
                    <div className="absolute left-0 right-0 top-1/2 h-1 bg-slate-100 -z-10 rounded-full"></div>

                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all ${step >= 1 ? 'bg-blue-600 text-white ring-4 ring-blue-50' : 'bg-slate-200 text-slate-500'}`}>1</div>
                    <div className={`flex-1 h-1 transition-all ${step >= 2 ? 'bg-blue-600' : 'bg-slate-100'}`}></div>

                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all ${step >= 2 ? 'bg-blue-600 text-white ring-4 ring-blue-50' : 'bg-slate-200 text-slate-500'}`}>2</div>
                    <div className={`flex-1 h-1 transition-all ${step >= 3 ? 'bg-blue-600' : 'bg-slate-100'}`}></div>

                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all ${step >= 3 ? 'bg-blue-600 text-white ring-4 ring-blue-50' : 'bg-slate-200 text-slate-500'}`}>3</div>
                </div>

                {step === 1 && renderStep1()}
                {step === 2 && renderStep2()}
                {step === 3 && renderStep3()}

            </div>
        </div>
    );
}
