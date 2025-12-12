'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { AlertTriangle, CheckCircle, Lock, X, ChevronRight, TrendingUp, Calendar, Box, Medal, ShieldAlert } from 'lucide-react';

const MONTHS = [
    { value: '1', label: 'January' }, { value: '2', label: 'February' }, { value: '3', label: 'March' },
    { value: '4', label: 'April' }, { value: '5', label: 'May' }, { value: '6', label: 'June' },
    { value: '7', label: 'July' }, { value: '8', label: 'August' }, { value: '9', label: 'September' },
    { value: '10', label: 'October' }, { value: '11', label: 'November' }, { value: '12', label: 'December' }
];

export default function SupplierDashboardPage() {
    const { user, loading: authLoading } = useAuth();
    const searchParams = useSearchParams();
    const router = useRouter();

    // We get supplierId from the AUTH USER, not the URL param
    const supplierId = user?.supplier_id;

    // console.log("Current User:", user); // Debug

    const initialYear = searchParams.get('year') || new Date().getFullYear().toString();
    const initialMonth = searchParams.get('month') || "";

    const [year, setYear] = useState(initialYear);
    const [month, setMonth] = useState(initialMonth);

    const [data, setData] = useState(null); // { supplier, stats, trend, failures }
    const [loading, setLoading] = useState(true);

    // Modal State
    const [selectedBooking, setSelectedBooking] = useState(null);

    useEffect(() => {
        if (!authLoading && user) {
            if (user.role !== 'supplier') {
                router.push('/login'); // Should actally be handled by Layout but double check
                return;
            }
            if (!supplierId) {
                console.error("No supplier_id found on user object");
                // Handle case where user is supplier but no ID linked?
            } else {
                fetchData();
            }
        }
    }, [user, authLoading, year, month]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const q = new URLSearchParams({ supplier_id: supplierId, year });
            if (month) q.append('month', month);

            // Re-using the ADMIN API is perfectly fine as long as we have the ID.
            // Security-wise, a real app would check if the requestor owns this data, 
            // but for Prototype we assume the Layout auth check + getting ID from session is enough.
            const res = await fetch(`/api/admin/dashboard/supplier?${q.toString()}`);
            if (!res.ok) throw new Error("Failed to fetch");
            const json = await res.json();
            setData(json);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handleFilterChange = (key, value) => {
        if (key === 'year') setYear(value);
        if (key === 'month') setMonth(value);

        // Update URL for sharing
        const newParams = new URLSearchParams(searchParams.toString());
        newParams.set(key, value);
        if (value === "") newParams.delete(key);
        router.replace(`/supplier/dashboard?${newParams.toString()}`);
    };

    const handleBookingClick = async (bookingId) => {
        try {
            const res = await fetch('/api/scan', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code: bookingId })
            });
            const d = await res.json();
            setSelectedBooking(d);
        } catch (error) {
            console.error(error);
            alert("Failed to load details");
        }
    };

    // ----- PERFORMANCE GRADE HELPER -----
    const getPerformanceGrade = (score) => {
        if (score >= 95) return {
            grade: 'Platinum',
            icon: <Medal size={48} className="text-slate-100" fill="url(#grad_plat)" />,
            color: 'from-slate-400 to-slate-100', // Metal gradient
            bg: 'bg-slate-800',
            text: 'text-white'
        };
        if (score >= 90) return {
            grade: 'Gold',
            icon: <Medal size={48} className="text-yellow-100" fill="#fcd34d" />,
            color: 'text-yellow-400',
            bg: 'bg-yellow-50',
            text: 'text-yellow-800'
        };
        if (score >= 80) return {
            grade: 'Silver',
            icon: <Medal size={48} className="text-slate-300" fill="#cbd5e1" />,
            color: 'text-slate-400',
            bg: 'bg-slate-100',
            text: 'text-slate-700'
        };
        return {
            grade: 'Risk',
            icon: <ShieldAlert size={48} className="text-red-500" />,
            color: 'text-red-500',
            bg: 'bg-red-50',
            text: 'text-red-700'
        };
    };

    // ----- CHART HELPERS (Copied from Admin View) -----
    const DonutChart = ({ pct, color, size = 120 }) => {
        const r = 40;
        const c = 60;
        const circum = 2 * Math.PI * r;
        const offset = circum - (pct / 100) * circum;

        return (
            <div className="relative flex justify-center items-center" style={{ width: size, height: size }}>
                <svg width={size} height={size} viewBox="0 0 120 120" className="transform -rotate-90">
                    <circle cx="60" cy="60" r={r} stroke="#f1f5f9" strokeWidth="12" fill="none" />
                    <circle
                        cx="60" cy="60" r={r}
                        stroke={color} strokeWidth="12" fill="none"
                        strokeDasharray={circum}
                        strokeDashoffset={offset}
                        strokeLinecap="round"
                        className="transition-all duration-1000 ease-out"
                    />
                </svg>
                <div className="absolute flex flex-col items-center">
                    <span className="text-2xl font-bold text-slate-800">{pct}%</span>
                </div>
            </div>
        );
    };

    const LineChart = ({ trend }) => {
        if (!trend) return null;
        const w = 800;
        const h = 200;
        const pad = 30;

        const points = trend.map((t, i) => {
            const x = pad + (i * ((w - 2 * pad) / 11));
            const y = (h - pad) - (t.otif / 100) * (h - 2 * pad);
            return `${x},${y}`;
        }).join(" ");

        const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

        return (
            <div className="w-full overflow-hidden">
                <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto">
                    {/* Gradient Defs for Platinum */}
                    <defs>
                        <linearGradient id="grad_plat" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor="#e2e8f0" />
                            <stop offset="100%" stopColor="#94a3b8" />
                        </linearGradient>
                        <linearGradient id="grad" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor="#3b82f6" stopOpacity={1} />
                            <stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
                        </linearGradient>
                    </defs>

                    {/* Grid Lines */}
                    <line x1={pad} y1={pad} x2={w - pad} y2={pad} stroke="#e2e8f0" strokeDasharray="4" />
                    <line x1={pad} y1={(h - pad + pad) / 2} x2={w - pad} y2={(h - pad + pad) / 2} stroke="#e2e8f0" strokeDasharray="4" />
                    <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="#e2e8f0" strokeDasharray="4" />

                    {/* Area Fill */}
                    <polyline points={`${pad},${h - pad} ${points} ${w - pad},${h - pad}`} fill="url(#grad)" opacity="0.2" />

                    {/* Line */}
                    <polyline points={points} fill="none" stroke="#3b82f6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

                    {/* Dots */}
                    {trend.map((t, i) => {
                        const x = pad + (i * ((w - 2 * pad) / 11));
                        const y = (h - pad) - (t.otif / 100) * (h - 2 * pad);
                        return (
                            <g key={i} className="group">
                                <circle cx={x} cy={y} r="4" fill="#3b82f6" className="group-hover:r-6 transition-all" />
                                <text x={x} y={h - 5} fontSize="10" textAnchor="middle" fill="#94a3b8" className="font-sans font-bold">
                                    {labels[i]}
                                </text>
                                {/* Tooltip */}
                                <rect x={x - 20} y={y - 30} width="40" height="20" rx="4" fill="#1e293b" className="opacity-0 group-hover:opacity-100 transition-opacity" />
                                <text x={x} y={y - 16} fontSize="10" textAnchor="middle" fill="white" className="opacity-0 group-hover:opacity-100 transition-opacity font-bold">
                                    {t.otif}%
                                </text>
                            </g>
                        );
                    })}
                </svg>
            </div>
        );
    };

    if (authLoading || loading) return <div className="p-10 text-center text-slate-400">Loading Dashboard...</div>;
    if (!data) return <div className="p-10 text-center text-red-400">Error loading data (Metrics unavailable)</div>;

    const grade = getPerformanceGrade(parseFloat(data.stats.otif_pct));

    return (
        <div className="bg-slate-50 relative pb-20">
            {/* Header */}
            <div className="flex justify-between items-end mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-slate-800">My Dashboard</h1>
                    <p className="text-slate-500 mt-1 flex items-center gap-2">
                        <Calendar size={16} /> Performance Report: {data.supplier.name}
                    </p>
                </div>

                <div className="flex gap-4">
                    <select
                        value={month}
                        onChange={e => handleFilterChange('month', e.target.value)}
                        className="p-3 border rounded-xl bg-white shadow-sm font-medium text-slate-700 w-40"
                    >
                        <option value="">All Months</option>
                        {MONTHS.map(m => (
                            <option key={m.value} value={m.value}>{m.label}</option>
                        ))}
                    </select>

                    <select
                        value={year}
                        onChange={e => handleFilterChange('year', e.target.value)}
                        className="p-3 border rounded-xl bg-white shadow-sm font-bold text-fuji-blue"
                    >
                        <option value="2025">2025</option>
                        <option value="2026">2026</option>
                        <option value="2027">2027</option>
                    </select>
                </div>
            </div>

            {/* TOP METRICS SECTION */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">

                {/* 1. Main OTIF Score & Grade */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between relative overflow-hidden">
                    <div className="z-10">
                        <p className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-1">OTIF Score</p>
                        <h2 className={`text-4xl font-black ${parseFloat(data.stats.otif_pct) >= 95 ? 'text-emerald-500' :
                                parseFloat(data.stats.otif_pct) >= 80 ? 'text-amber-500' : 'text-red-500'
                            }`}>
                            {data.stats.otif_pct}%
                        </h2>
                        <div className="flex items-center gap-2 mt-2">
                            <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${grade.bg} ${grade.text}`}>
                                {grade.grade}
                            </span>
                        </div>
                    </div>
                    <DonutChart
                        pct={parseFloat(data.stats.otif_pct)}
                        color={parseFloat(data.stats.otif_pct) >= 95 ? '#10b981' : parseFloat(data.stats.otif_pct) >= 80 ? '#f59e0b' : '#ef4444'}
                    />
                </div>

                {/* 2. Breakdown Stats */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col justify-center gap-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-100 text-blue-600 rounded-lg"><TrendingUp size={20} /></div>
                            <div>
                                <p className="text-xs font-bold text-slate-400 uppercase">On-Time</p>
                                <p className="text-xl font-bold text-slate-800">{data.stats.on_time_pct}%</p>
                            </div>
                        </div>
                        <div className="h-10 w-px bg-slate-100"></div>
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-purple-100 text-purple-600 rounded-lg"><Box size={20} /></div>
                            <div>
                                <p className="text-xs font-bold text-slate-400 uppercase">In-Full</p>
                                <p className="text-xl font-bold text-slate-800">{data.stats.in_full_pct}%</p>
                            </div>
                        </div>
                    </div>
                    <div className="pt-4 border-t border-slate-50">
                        <p className="text-xs text-slate-400 text-center uppercase tracking-wider">Total Deliveries ({month ? MONTHS.find(m => m.value == month)?.label : 'Year'})</p>
                        <p className="text-center text-3xl font-black text-slate-700 mt-1">{data.stats.total_bookings}</p>
                    </div>
                </div>

                {/* 3. Performance Grade Card (Updated Icons) */}
                <div className={`p-6 rounded-2xl shadow-sm border flex flex-col justify-between ${grade.grade === 'Platinum' ? 'bg-slate-900 border-slate-700 text-white' :
                        grade.grade === 'Gold' ? 'bg-amber-50 border-amber-200' :
                            grade.grade === 'Silver' ? 'bg-slate-100 border-slate-200' : 'bg-red-50 border-red-100'
                    }`}>
                    <div className="flex justify-between items-start">
                        <div>
                            <p className={`text-xs font-bold uppercase tracking-wider mb-1 ${grade.grade === 'Platinum' ? 'text-slate-400' : 'text-slate-500'}`}>Performance Tier</p>
                            <h3 className={`text-2xl font-black ${grade.grade === 'Platinum' ? 'text-white' : 'text-slate-800'}`}>{grade.grade}</h3>
                        </div>
                        {grade.icon}
                    </div>

                    <div className="mt-4 pt-4 border-t border-white/10 text-[10px] space-y-2 opacity-90">
                        <div className="flex justify-between items-center">
                            <span className="flex items-center gap-2"><Medal size={12} className="text-slate-300" fill="#e2e8f0" /> Platinum</span>
                            <span>&gt;95%</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="flex items-center gap-2"><Medal size={12} className="text-yellow-400" fill="#fcd34d" /> Gold</span>
                            <span>90-95%</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="flex items-center gap-2"><Medal size={12} className="text-slate-400" fill="#cbd5e1" /> Silver</span>
                            <span>80-90%</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="flex items-center gap-2"><ShieldAlert size={12} className="text-red-400" /> Risk</span>
                            <span>&lt;80%</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* MIDDLE: TREND CHART */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 mb-8">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                        <TrendingUp className="text-fuji-blue" /> Monthly Performance Trend
                    </h3>
                    <div className="flex gap-2 text-xs font-bold">
                        <span className="flex items-center gap-1 text-emerald-600"><div className="w-2 h-2 rounded-full bg-emerald-500"></div> Target 95%</span>
                    </div>
                </div>
                <LineChart trend={data.trend} />
            </div>

            {/* BOTTOM: FAILURES GRID */}
            <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden min-h-[400px]">
                <div className="p-6 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
                    <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                        <AlertTriangle className="text-amber-500" />
                        Failed Bookings Report
                    </h3>
                    <span className="bg-fuji-red text-white text-xs font-bold px-3 py-1 rounded-full shadow-sm">
                        {data.failures.length} Issues
                    </span>
                </div>

                <div className="p-6">
                    {data.failures.length === 0 ? (
                        <div className="text-center py-16 bg-emerald-50 rounded-xl border border-emerald-100 max-w-lg mx-auto mt-8">
                            <CheckCircle className="mx-auto text-emerald-500 mb-4" size={48} />
                            <h3 className="text-xl font-bold text-emerald-800 mb-2">Perfect Performance!</h3>
                            <p className="text-emerald-700">No failed bookings found for this period.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {data.failures.map(book => (
                                <div
                                    key={book.id}
                                    onClick={() => handleBookingClick(book.id)}
                                    className="p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md hover:border-fuji-blue hover:bg-slate-50 cursor-pointer transition-all bg-white group"
                                >
                                    <div className="flex justify-between items-start mb-3">
                                        <div className="flex flex-col">
                                            <span className="font-mono font-bold text-lg text-fuji-blue group-hover:underline">{book.booking_ref}</span>
                                            <span className="text-xs text-slate-500 font-medium mt-1">{new Date(book.scheduled_date).toLocaleDateString()}</span>
                                        </div>
                                        <span className="text-slate-400">
                                            <ChevronRight size={18} />
                                        </span>
                                    </div>
                                    <div className="space-y-2">
                                        {book.failure_type.split(', ').map((type, i) => (
                                            <div key={i} className={`flex items-center gap-2 text-sm font-semibold px-3 py-2 rounded-lg
                                                ${type.includes('Late') ? 'bg-amber-100 text-amber-800' :
                                                    type.includes('Wrong') ? 'bg-purple-100 text-purple-800' :
                                                        'bg-red-100 text-red-800'}`}>
                                                <AlertTriangle size={14} />
                                                {type}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Read-Only Modal (Reused) */}
            {selectedBooking && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="p-4 bg-slate-900 text-white flex justify-between items-center">
                            <div>
                                <h2 className="text-xl font-bold flex items-center gap-2">
                                    <Lock size={18} className="text-white/50" />
                                    {selectedBooking.booking.booking_ref}
                                </h2>
                                <p className="text-xs text-white/60 uppercase tracking-wider">{selectedBooking.booking.supplier_name}</p>
                            </div>
                            <button onClick={() => setSelectedBooking(null)} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X size={24} /></button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-6">

                            {/* Header Info Grid */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-bold text-slate-400 uppercase">Date</label>
                                    <div className="p-3 bg-slate-50 rounded-lg font-medium border border-slate-200">
                                        {new Date(selectedBooking.booking.scheduled_date).toLocaleDateString()}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-400 uppercase">Time</label>
                                    <div className="p-3 bg-slate-50 rounded-lg font-medium border border-slate-200">
                                        {selectedBooking.booking.expected_arrival_time}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-400 uppercase">Dock</label>
                                    <div className="p-3 bg-slate-50 rounded-lg font-medium border border-slate-200">
                                        {selectedBooking.booking.dock_name}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-400 uppercase">License Plate</label>
                                    <div className="p-3 bg-slate-50 rounded-lg font-medium border border-slate-200">
                                        {selectedBooking.booking.truck_license_plate}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-400 uppercase">Driver Phone</label>
                                    <div className="p-3 bg-slate-50 rounded-lg font-medium border border-slate-200">
                                        {selectedBooking.booking.driver_phone}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-slate-400 uppercase">Status</label>
                                    <div className="p-3 bg-slate-50 rounded-lg font-medium border border-slate-200 capitalize">
                                        {selectedBooking.booking.status}
                                    </div>
                                </div>
                            </div>

                            {/* Actuals Section */}
                            <div>
                                <h3 className="font-bold text-slate-800 mb-3 border-b pb-2">Actuals, Items & Exceptions</h3>
                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                                        <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">Actual In</label>
                                        <div className="font-mono font-bold text-slate-700">
                                            {selectedBooking.booking.actual_in_time
                                                ? new Date(selectedBooking.booking.actual_in_time).toLocaleString('en-GB')
                                                : '-'}
                                        </div>
                                    </div>
                                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                                        <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">Actual Out</label>
                                        <div className="font-mono font-bold text-slate-700">
                                            {selectedBooking.booking.actual_out_time
                                                ? new Date(selectedBooking.booking.actual_out_time).toLocaleString('en-GB')
                                                : '-'}
                                        </div>
                                    </div>
                                </div>

                                {/* Items Table */}
                                <div className="border rounded-xl overflow-hidden">
                                    <table className="w-full text-sm text-left">
                                        <thead className="bg-slate-50 text-slate-500 font-semibold border-b">
                                            <tr>
                                                <th className="p-3">Part</th>
                                                <th className="p-3 text-center">Plan</th>
                                                <th className="p-3 text-center">Actual</th>
                                                <th className="p-3">Unit</th>
                                                <th className="p-3">Remark</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {selectedBooking.items.map(item => (
                                                <tr key={item.id} className={item.actual_qty < item.quantity ? "bg-red-50" : ""}>
                                                    <td className="p-3 font-medium">{item.product_name}</td>
                                                    <td className="p-3 text-center">{item.quantity}</td>
                                                    <td className={`p-3 text-center font-bold ${item.actual_qty < item.quantity ? "text-red-600" : "text-emerald-600"}`}>
                                                        {item.actual_qty || '-'}
                                                    </td>
                                                    <td className="p-3 text-slate-500">Roll</td>
                                                    <td className="p-3 text-slate-400 italic">{item.actual_remark || '-'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
