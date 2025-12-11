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

    // Form State for Actuals
    const [actuals, setActuals] = useState({
        actual_in_time: '',
        actual_out_time: '',
        items: [] // { id, quantity, remark, actual_qty, actual_remark }
    });

    // Exception State
    const [isExceptionOpen, setIsExceptionOpen] = useState(false);
    const [exceptionData, setExceptionData] = useState({
        incident_type: 'Late Arrival',
        incident_reason: ''
    });

    // Scanner logic
    useEffect(() => {
        // Only initialize scanner if we are NOT viewing result yet
        if (!bookingData && !scanResult) {
            const scanner = new Html5QrcodeScanner(
                "reader",
                { fps: 10, qrbox: { width: 250, height: 250 } },
                /* verbose= */ false
            );

            scanner.render(onScanSuccess, onScanFailure);

            function onScanSuccess(decodedText, decodedResult) {
                console.log(`Code matched = ${decodedText}`, decodedResult);
                setScanResult(decodedText);
                scanner.clear();
                handleFetchBooking(decodedText);
            }

            function onScanFailure(error) {
                // handle scan failure, usually better to ignore and keep scanning.
                // console.warn(`Code scan error = ${error}`);
            }

            return () => {
                scanner.clear().catch(err => console.error("Failed to clear scanner", err));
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
            // Format for datetime-local: YYYY-MM-DDTHH:MM
            const localISOTime = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);

            setActuals({
                actual_in_time: localISOTime,
                items: data.items.map(i => ({
                    id: i.id,
                    product_name: i.product_name,
                    planned_qty: i.quantity, // reference
                    actual_qty: i.quantity, // default to planned
                    actual_remark: ''
                }))
            });

        } catch (err) {
            console.error(err);
            setError(err.message);
            // Allow retry
            setScanResult(null);
        } finally {
            setLoading(false);
        }
    };

    const handleManualSubmit = (e) => {
        e.preventDefault();
        if (manualCode) handleFetchBooking(manualCode);
    };

    const handleSave = async () => {
        if (!bookingData) return;
        setLoading(true);
        try {
            const payload = {
                actual_in_time: actuals.actual_in_time,
                actual_out_time: actuals.actual_out_time || new Date().toISOString(), // Default to now if not set? Or leave null? 
                // Usually out time is set when they leave. But for this flow, user asked "Save" at the end.
                // Maybe "Enter Actual In" first?
                // The prompt Step 14-16: "Scan -> Verify Time -> Save In Time -> Save Qty -> Save Out Time".
                // Simplification for MVP: Save all at once or In then Out.
                // Let's assume this form is filled "During/After" process.
                // Or maybe "Check In" button?
                // Let's stick to "Save Actuals" effectively completing the "Receive" process.

                items: actuals.items.map(i => ({
                    id: i.id,
                    actual_qty: i.actual_qty,
                    actual_remark: i.actual_remark
                })),

                // recorded_by? Need user context. Assume Admin from session (handled by auth or passed?)
                // API expects 'recorded_by'. We can get it from session if we useAuth/session.
                // For now let's omit or rely on API to get user from session/context if implemented. 
                // API `app/api/bookings/[id]/actual/route.js` takes `recorded_by` from body.
                // We'll trust the API or default to NULL.

                exception_data: isExceptionOpen ? exceptionData : null
            };

            const res = await fetch(`/api/bookings/${bookingData.booking.id}/actual`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                alert('Booking Processed Successfully');
                // Reset
                setBookingData(null);
                setScanResult(null);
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

                <div className="w-full max-w-sm bg-black rounded-3xl overflow-hidden shadow-2xl border-8 border-white relative ring-4 ring-slate-100">
                    <div id="reader" className="w-full h-full"></div>
                    {!scanResult && <p className="text-center py-4 text-slate-400 absolute bottom-0 w-full bg-black/50 backdrop-blur">Position QR Code in frame</p>}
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
    const statusColorClass = isGreen ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : analysis.color === 'red' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-amber-50 text-amber-700 border-amber-200';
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
                        <h1 className="text-4xl font-bold tracking-tight text-white">{booking.booking_ref}</h1>
                    </div>
                    <button onClick={() => { setBookingData(null); setScanResult(null); }} className="bg-white/10 p-2 rounded-full hover:bg-white/20 backdrop-blur-md transition-all border border-white/10"><X size={24} /></button>
                </div>

                <div className="flex items-center gap-4 bg-white/10 p-4 rounded-xl backdrop-blur-md border border-white/10 relative z-10">
                    <div className="p-3 bg-white/10 rounded-lg">
                        <Clock size={24} className="text-white" />
                    </div>
                    <div className="flex-1">
                        <p className="text-xs text-white/70 font-medium uppercase tracking-wide">Current Time</p>
                        <p className="font-mono font-bold text-xl text-white tracking-wide">{analysis.currentTime}</p>
                    </div>
                    <div className={`px-4 py-2 rounded-lg text-sm font-bold bg-white text-fuji-blue shadow-lg uppercase tracking-wider`}>
                        {analysis.status}
                    </div>
                </div>
                {analysis.message && (
                    <div className="mt-4 p-3 bg-red-500/20 rounded-lg border border-red-500/30 text-white/90 text-sm font-medium flex items-start gap-2">
                        <AlertTriangle size={16} className="mt-0.5" />
                        {analysis.message}
                    </div>
                )}
            </div>

            <main className="px-4 max-w-lg mx-auto space-y-6">

                {/* 1. Time Recording */}
                <div className="bg-white p-6 rounded-xl shadow-[0_2px_4px_rgba(0,0,0,0.05)] border-t-2 border-fuji-blue">
                    <h3 className="font-bold text-fuji-charcoal mb-4 flex items-center gap-2"><Clock size={18} className="text-fuji-blue" /> Actual Timestamps</h3>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-bold text-fuji-grey mb-1 block uppercase tracking-wide">In Time</label>
                            <input
                                type="datetime-local"
                                className="w-full bg-fuji-bg border border-slate-200 rounded p-2 text-sm font-mono focus:border-fuji-blue focus:ring-1 focus:ring-fuji-blue outline-none transition-all"
                                value={actuals.actual_in_time}
                                onChange={e => setActuals({ ...actuals, actual_in_time: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-fuji-grey mb-1 block uppercase tracking-wide">Out Time</label>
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

                {/* 3. Exception Reporting */}
                <div className="bg-white p-6 rounded-xl shadow-[0_2px_4px_rgba(0,0,0,0.05)] border-t-2 border-fuji-red">
                    <div className="flex justify-between items-center mb-2 cursor-pointer group" onClick={() => setIsExceptionOpen(!isExceptionOpen)}>
                        <h3 className="font-bold text-fuji-charcoal flex items-center gap-2 group-hover:text-fuji-red transition-colors"><AlertOctagon size={18} className={isExceptionOpen ? "text-fuji-red" : "text-slate-400"} /> Report Exception</h3>
                        <span className="text-2xl text-slate-400 group-hover:text-fuji-red transition-colors">{isExceptionOpen ? '-' : '+'}</span>
                    </div>

                    {isExceptionOpen && (
                        <div className="mt-4 space-y-3 animate-in fade-in slide-in-from-top-2">
                            <select
                                className="w-full p-3 border border-slate-300 rounded bg-fuji-bg focus:border-fuji-red focus:ring-1 focus:ring-fuji-red outline-none"
                                value={exceptionData.incident_type}
                                onChange={(e) => setExceptionData({ ...exceptionData, incident_type: e.target.value })}
                            >
                                <option value="Late Arrival">Late Arrival</option>
                                <option value="Wrong Documents">Wrong Documents</option>
                                <option value="Damaged Goods">Damaged Goods</option>
                                <option value="Safety Violation">Safety Violation</option>
                                <option value="Other">Other</option>
                            </select>
                            <textarea
                                placeholder="Describe the incident..."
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
                        ${loading ? 'bg-slate-400 cursor-not-allowed' : 'bg-fuji-blue hover:bg-blue-800'}`}
                >
                    <Save size={20} /> {loading ? 'Saving...' : 'Complete & Save'}
                </button>

            </main>
        </div>
    );
}
