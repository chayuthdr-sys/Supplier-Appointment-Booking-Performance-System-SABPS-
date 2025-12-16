'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { Camera, Search, AlertOctagon, CheckCircle, Clock, Package, AlertTriangle, Save, Home, X } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function AdminScanPage() {
    const router = useRouter();
    const [scanResult, setScanResult] = useState(null);
    const [manualCode, setManualCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [bookingData, setBookingData] = useState(null);
    const [error, setError] = useState('');
    const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);

    // Form State for Actuals
    const [actuals, setActuals] = useState({
        actual_in_time: '',
        actual_out_time: '',
        items: [] // { id, quantity, remark, actual_qty, actual_remark }
    });

    // Arrival Status State (New)
    const [arrivalStatus, setArrivalStatus] = useState({
        status: '', // 'Late', 'Early', 'Wrong Date', 'On Time'
        remark: ''
    });

    // Exception State
    const [isExceptionOpen, setIsExceptionOpen] = useState(false);
    const [exceptionData, setExceptionData] = useState({
        incident_type: '',
        incident_reason: ''
    });

    // Auto-detect arrival status
    useEffect(() => {
        if (bookingData && bookingData.analysis) {
            const { status, message } = bookingData.analysis;

            // Set Arrival Status (Time Irregularity)
            // This is distinct from "Exceptions" (Waivers)
            setArrivalStatus(prev => ({
                ...prev,
                status: status,
                remark: message // Default remark from analysis
            }));

            // We do NOT auto-open Exception panel anymore.
            // Exception panel is strictly for manual reporting of waivers/damages.
        }
    }, [bookingData]);

    // Scanner logic
    const scannerRef = useRef(null);

    useEffect(() => {
        // Only initialize scanner if we are NOT viewing result yet and scanner is not already active
        if (!bookingData && !scanResult && !scannerRef.current) {

            // Short timeout to ensure DOM is ready
            const timer = setTimeout(() => {
                // Check again
                if (scannerRef.current) return;

                const scanner = new Html5QrcodeScanner(
                    "reader",
                    {
                        fps: 10,
                        qrbox: { width: 250, height: 250 },
                        aspectRatio: 1.0,
                        showTorchButtonIfSupported: true,
                        rememberLastUsedCamera: true
                    },
                    /* verbose= */ false
                );

                scannerRef.current = scanner;

                scanner.render(onScanSuccess, (err) => {
                    // Ignore failures while scanning
                    // console.warn(err);
                });

                function onScanSuccess(decodedText, decodedResult) {
                    console.log(`Code matched = ${decodedText}`, decodedResult);
                    setScanResult(decodedText);

                    // Cleanup properly
                    scanner.clear().then(() => {
                        scannerRef.current = null;
                        handleFetchBooking(decodedText);
                    }).catch(err => {
                        console.error("Failed to clear scanner", err);
                        // Force proceed anyway
                        handleFetchBooking(decodedText);
                    });
                }
            }, 100);

            return () => {
                clearTimeout(timer);
                if (scannerRef.current) {
                    scannerRef.current.clear().catch(err => console.error("Cheanup error", err));
                    scannerRef.current = null;
                }
            };
        }
    }, [bookingData, scanResult]);

    const handleFetchBooking = async (code) => {
        setLoading(true);
        setError('');
        try {
            const res = await fetch('/api/scan', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code })
            });

            if (!res.ok) {
                throw new Error('Booking not found or invalid code');
            }

            const data = await res.json();
            setBookingData(data);

            // Initialize Form Data
            const now = new Date();
            const localISOTime = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);

            // Logic:
            // 1. If actual_in_time exists in DB, use it (do not overwrite).
            // 2. If actual_in_time is missing, default to NOW (Arrival Scan).
            // 3. If actual_in_time exists, assume this is Departure Scan -> Default actual_out_time to NOW.

            let inTime = '';
            let outTime = '';

            if (data.booking.actual_in_time) {
                // Existing In Time (Format for input)
                const inDate = new Date(data.booking.actual_in_time);
                inTime = new Date(inDate.getTime() - (inDate.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);

                // Default Out Time to Now (since In Time is already there)
                outTime = localISOTime;
            } else {
                // New Arrival
                inTime = localISOTime;
                outTime = '';
            }

            setActuals({
                actual_in_time: inTime,
                actual_out_time: outTime,
                items: data.items.map(item => ({
                    id: item.id,
                    product_name: item.product_name,
                    planned_qty: item.quantity, // Correct mapping
                    actual_qty: item.actual_qty || item.quantity,
                    actual_remark: item.actual_remark || ''
                }))
            });

        } catch (err) {
            console.error(err);
            setError('Booking not found. Please try again.');
            setScanResult(null); // Reset to allow retry
        } finally {
            setLoading(false);
        }
    };

    const handleManualSubmit = (e) => {
        e.preventDefault();
        if (manualCode.trim()) {
            setScanResult(manualCode);
            handleFetchBooking(manualCode);
        }
    };

    const handleSave = async () => {
        setLoading(true);
        try {
            const payload = {
                actual_in_time: actuals.actual_in_time,
                actual_out_time: actuals.actual_out_time || null,
                items: actuals.items.map(item => ({
                    id: item.id,
                    actual_qty: item.actual_qty,
                    actual_remark: item.actual_remark
                })),

                // New: Arrival Status (Time Irregularity)
                arrival_status: arrivalStatus.status,
                arrival_remark: arrivalStatus.remark,

                // Exception Data (Only if panel is open AND type is selected)
                exception_data: (isExceptionOpen && exceptionData.incident_type) ? exceptionData : null
            };

            const res = await fetch(`/api/bookings/${bookingData.booking.id}/actual`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                setIsSuccessModalOpen(true);
            } else {
                const err = await res.json();
                alert(`Error: ${err.error}`);
            }

        } catch (err) {
            console.error(err);
            alert('Failed to save data');
        } finally {
            setLoading(false);
        }
    };

    // Render Scanner View
    if (!bookingData) {
        return (
            <div className="min-h-screen bg-fuji-bg text-fuji-charcoal flex flex-col items-center p-6">
                <header className="w-full max-w-4xl flex justify-between items-center py-4 mb-8 border-b border-slate-200">
                    <h1 className="text-2xl font-bold flex items-center gap-3 text-fuji-blue">
                        <div className="p-2 bg-fuji-blue/10 rounded-lg">
                            <Camera className="text-fuji-blue" />
                        </div>
                        Scan Booking
                    </h1>
                    <button onClick={() => router.push('/admin/schedule')} className="p-2 bg-white border border-slate-200 text-fuji-grey hover:text-fuji-blue rounded-lg shadow-sm hover:shadow-md transition-all">
                        <Home size={20} />
                    </button>
                </header>

                {/* Updated Container: Black bg with White text for visibility */}
                <div className="w-full max-w-md bg-black rounded-3xl shadow-2xl border-4 border-white relative ring-4 ring-slate-100 p-2 text-white [&_a]:text-white [&_a]:underline [&_span]:text-white [&_div]:text-white">
                    <div id="reader" className="w-full"></div>
                    {/* Html5QrcodeScanner renders its own UI. We use Tailwind arbitrary groups to force text color. */}
                </div>

                <div className="w-full max-w-sm mt-8 px-4">
                    <div className="relative flex py-5 items-center">
                        <div className="flex-grow border-t border-slate-300"></div>
                        <span className="flex-shrink mx-4 text-slate-400 text-sm font-medium uppercase tracking-wider">Manual Entry</span>
                        <div className="flex-grow border-t border-slate-300"></div>
                    </div>

                    <form onSubmit={handleManualSubmit} className="flex gap-2 shadow-sm">
                        <input
                            type="text"
                            placeholder="Enter Booking ID / Ref"
                            className="flex-1 bg-white border border-slate-300 rounded-l-lg px-4 py-3 text-fuji-charcoal placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-fuji-blue focus:border-transparent font-mono"
                            value={manualCode}
                            onChange={e => setManualCode(e.target.value)}
                        />
                        <button type="submit" className="bg-fuji-red px-6 rounded-r-lg font-bold text-white hover:bg-red-700 transition-colors flex items-center justify-center">
                            <Search size={20} />
                        </button>
                    </form>
                    {error && (
                        <div className="mt-4 flex items-center gap-2 text-fuji-red bg-red-50 p-3 rounded-lg border border-red-100 animate-in slide-in-from-top-2">
                            <AlertTriangle size={18} />
                            <p className="text-sm font-medium">{error}</p>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // Render Result View
    const { booking, analysis } = bookingData;
    const isGreen = analysis.color === 'green';
    const StatusIcon = isGreen ? CheckCircle : AlertTriangle;

    return (
        <div className="min-h-screen bg-fuji-bg pb-20">
            {/* Header */}
            <div className={`p-8 ${isGreen ? 'bg-fuji-blue' : 'bg-slate-800'} text-white shadow-xl rounded-b-[2rem] mb-8 transition-colors duration-500 relative overflow-hidden`}>
                <div className="absolute top-0 right-0 p-8 opacity-10">
                    <StatusIcon size={120} />
                </div>

                <div className="flex justify-between items-start mb-6 relative z-10">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            {isGreen && <CheckCircle className="text-emerald-400" size={18} />}
                            <h2 className="text-xs opacity-90 uppercase tracking-widest font-bold text-white/80">Booking Verification</h2>
                        </div>
                        <h1 className="text-4xl font-bold tracking-tight text-white mb-2">{booking.booking_ref}</h1>
                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${booking.status === 'arrived' ? 'bg-white text-fuji-blue' :
                            booking.status === 'completed' ? 'bg-emerald-400 text-white' :
                                booking.status === 'booked' ? 'bg-amber-400 text-amber-900' :
                                    'bg-slate-700 text-slate-300'
                            }`}>
                            Current Status: {booking.status}
                        </span>
                    </div>
                    <button onClick={() => { setBookingData(null); setScanResult(null); }} className="bg-white/10 p-2 rounded-full hover:bg-white/20 backdrop-blur-md transition-all border border-white/10"><X size={24} /></button>
                </div>

                <div className="grid grid-cols-2 gap-6 relative z-10">
                    <div>
                        <p className="text-white/60 text-xs uppercase font-bold tracking-wider mb-1">Supplier</p>
                        <p className="font-semibold text-lg leading-tight">{booking.supplier_name}</p>
                    </div>
                    <div className="text-right">
                        <p className="text-white/60 text-xs uppercase font-bold tracking-wider mb-1">Dock</p>
                        <p className="font-semibold text-lg">{booking.dock_name || 'Unassigned'}</p>
                    </div>
                </div>
            </div>

            <main className="max-w-3xl mx-auto px-6 space-y-6 -mt-12 relative z-20">

                {/* 0. Time Status (New Section) */}
                {arrivalStatus.status !== 'On Time' && (
                    <div className="bg-white p-6 rounded-xl shadow-[0_2px_4px_rgba(0,0,0,0.05)] border-l-4 border-amber-400">
                        <h3 className="font-bold text-amber-600 mb-2 flex items-center gap-2">
                            <Clock size={18} /> {arrivalStatus.status}
                        </h3>
                        <p className="text-xs text-slate-500 mb-3">{analysis.message}</p>
                        <input
                            type="text"
                            className="w-full bg-slate-50 border border-slate-200 rounded p-3 text-sm focus:border-amber-400 focus:ring-1 focus:ring-amber-400 outline-none"
                            placeholder="Reason for time discrepancy (Optional)"
                            value={arrivalStatus.remark}
                            onChange={(e) => setArrivalStatus({ ...arrivalStatus, remark: e.target.value })}
                        />
                    </div>
                )}

                {/* 1. Time Recording */}
                <div className="bg-white p-6 rounded-xl shadow-[0_2px_4px_rgba(0,0,0,0.05)]">
                    <h3 className="font-bold text-fuji-charcoal mb-4 flex items-center gap-2"><Clock size={18} className="text-fuji-blue" /> Actual Times</h3>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-400 mb-1">In Time</label>
                            <input
                                type="datetime-local"
                                className="w-full bg-fuji-bg border border-slate-200 rounded p-2 text-sm font-mono focus:border-fuji-blue focus:ring-1 focus:ring-fuji-blue outline-none transition-all"
                                value={actuals.actual_in_time}
                                onChange={e => setActuals({ ...actuals, actual_in_time: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-400 mb-1">Out Time</label>
                            <input
                                type="datetime-local"
                                className="w-full bg-fuji-bg border border-slate-200 rounded p-2 text-sm font-mono focus:border-fuji-blue focus:ring-1 focus:ring-fuji-blue outline-none transition-all"
                                value={actuals.actual_out_time}
                                onChange={e => setActuals({ ...actuals, actual_out_time: e.target.value })}
                            />
                        </div>
                    </div>
                </div>

                {/* 2. Items Verification */}
                <div className="bg-white p-6 rounded-xl shadow-[0_2px_4px_rgba(0,0,0,0.05)] border-t-2 border-fuji-blue">
                    <h3 className="font-bold text-fuji-charcoal mb-4 flex items-center gap-2"><Package size={18} className="text-fuji-blue" /> Receive Items</h3>
                    <div className="space-y-4">
                        {actuals.items.length === 0 ? (
                            <div className="text-center py-6 text-slate-400 bg-slate-50 rounded-lg border border-dashed border-slate-200">
                                <p className="text-sm">No items scheduled for this booking.</p>
                            </div>
                        ) : (
                            actuals.items.map((item, idx) => (
                                <div key={item.id} className="border-b border-slate-100 pb-4 last:border-0 last:pb-0">
                                    <div className="flex justify-between items-start mb-2">
                                        <span className="font-medium text-fuji-charcoal">{item.product_name}</span>
                                        <span className="text-xs bg-slate-100 px-2 py-1 rounded text-slate-500 font-mono">Plan: {item.planned_qty}</span>
                                    </div>
                                    <div className="flex gap-3">
                                        <div className="w-24">
                                            <input
                                                type="number"
                                                className={`w-full p-2 border rounded font-bold text-center transition-all ${item.actual_qty !== item.planned_qty ? 'border-amber-400 bg-amber-50 text-amber-800' : 'border-slate-200 bg-fuji-bg'}`}
                                                value={item.actual_qty}
                                                onChange={(e) => {
                                                    const newItems = [...actuals.items];
                                                    newItems[idx].actual_qty = parseInt(e.target.value) || 0;
                                                    setActuals({ ...actuals, items: newItems });
                                                }}
                                            />
                                        </div>
                                        <div className="flex-1">
                                            <input
                                                type="text"
                                                placeholder="Remark (Optional)"
                                                className="w-full p-2 border border-slate-200 rounded text-sm bg-fuji-bg focus:border-fuji-blue focus:ring-1 focus:ring-fuji-blue outline-none"
                                                value={item.actual_remark}
                                                onChange={(e) => {
                                                    const newItems = [...actuals.items];
                                                    newItems[idx].actual_remark = e.target.value;
                                                    setActuals({ ...actuals, items: newItems });
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* 3. Exception Details (Manual Only) */}
                <div className="bg-white p-6 rounded-xl shadow-[0_2px_4px_rgba(0,0,0,0.05)] border-t-2 border-fuji-red">
                    <div className="flex justify-between items-center mb-2 cursor-pointer group" onClick={() => setIsExceptionOpen(!isExceptionOpen)}>
                        <h3 className="font-bold text-fuji-charcoal flex items-center gap-2 group-hover:text-fuji-red transition-colors"><AlertOctagon size={18} className={isExceptionOpen ? "text-fuji-red" : "text-slate-400"} /> Report Special Exception (Waiver)</h3>
                        <span className="text-2xl text-slate-400 group-hover:text-fuji-red transition-colors">{isExceptionOpen ? '-' : '+'}</span>
                    </div>

                    {isExceptionOpen && (
                        <div className="mt-4 space-y-3 animate-in fade-in slide-in-from-top-2">
                            <div className="p-3 bg-red-50 text-red-700 text-xs rounded mb-3">
                                Only use this for special cases (e.g. Damages, Lost Keycard) or Waivers. Time issues are recorded above.
                            </div>
                            <select
                                className="w-full p-3 border border-slate-300 rounded bg-fuji-bg focus:border-fuji-red focus:ring-1 focus:ring-fuji-red outline-none"
                                value={exceptionData.incident_type}
                                onChange={(e) => setExceptionData({ ...exceptionData, incident_type: e.target.value })}
                            >
                                <option value="">Select Exception Type...</option>
                                <option value="WRONG_DOC">Wrong Documents</option>
                                <option value="DAMAGED">Damaged Goods</option>
                                <option value="SAFETY_VIOLATION">Safety Violation</option>
                                <option value="OTHER">Other / Waiver</option>
                            </select>
                            <textarea
                                placeholder="Describe details..."
                                className="w-full p-3 border border-slate-300 rounded bg-fuji-bg h-24 resize-none focus:border-fuji-red focus:ring-1 focus:ring-fuji-red outline-none"
                                value={exceptionData.incident_reason}
                                onChange={(e) => setExceptionData({ ...exceptionData, incident_reason: e.target.value })}
                            ></textarea>
                        </div>
                    )}
                </div>

                {/* Finish Button */}
                <button
                    onClick={handleSave}
                    disabled={loading}
                    className={`w-full py-4 text-white font-bold rounded shadow-lg flex items-center justify-center gap-3 transition-all transform active:scale-[0.98] mb-8 uppercase tracking-wider
                        ${loading ? 'bg-slate-400 cursor-not-allowed' :
                            booking.status === 'arrived' ? 'bg-fuji-blue hover:bg-blue-800' : 'bg-emerald-500 hover:bg-emerald-600'}`}
                >
                    <Save size={20} />
                    {loading ? 'Saving...' :
                        booking.status === 'arrived' ? 'Complete & Exit' : 'Confirm Arrival'}
                </button>

            </main>

            {/* Success Modal */}
            {isSuccessModalOpen && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
                    <div className="bg-white rounded-3xl p-8 max-w-sm w-full mx-4 text-center shadow-2xl scale-100 animate-in zoom-in-95 duration-200">
                        <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <CheckCircle size={48} className="text-emerald-600" />
                        </div>
                        <h2 className="text-2xl font-bold text-fuji-charcoal mb-2">Success!</h2>
                        <p className="text-slate-500 mb-8">Booking data has been saved successfully.</p>
                        <button
                            onClick={() => {
                                setIsSuccessModalOpen(false);
                                setBookingData(null);
                                setScanResult(null);
                            }}
                            className="w-full py-3 bg-fuji-blue text-white font-bold rounded-xl shadow-lg hover:bg-blue-700 hover:shadow-xl transition-all"
                        >
                            Scan Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
