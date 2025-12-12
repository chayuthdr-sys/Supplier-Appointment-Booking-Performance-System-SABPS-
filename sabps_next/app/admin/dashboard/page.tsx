'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { BarChart2, Calendar, Award, TrendingUp, AlertTriangle, CheckCircle, Search, X, ChevronRight, Lock } from 'lucide-react';

const MONTHS = [
    { value: '1', label: 'January' }, { value: '2', label: 'February' }, { value: '3', label: 'March' },
    { value: '4', label: 'April' }, { value: '5', label: 'May' }, { value: '6', label: 'June' },
    { value: '7', label: 'July' }, { value: '8', label: 'August' }, { value: '9', label: 'September' },
    { value: '10', label: 'October' }, { value: '11', label: 'November' }, { value: '12', label: 'December' }
];

export default function DashboardPage() {
    const router = useRouter();
    const [stats, setStats] = useState([]);
    const [loading, setLoading] = useState(true);
    const [year, setYear] = useState('2025');
    const [month, setMonth] = useState(""); // "" = All Months

    useEffect(() => {
        fetchStats();
    }, [year, month]);

    const fetchStats = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ year });
            if (month) params.append('month', month);

            const res = await fetch(`/api/admin/dashboard/perf?${params.toString()}`);
            const data = await res.json();
            setStats(data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handleSupplierClick = (supplier) => {
        // Navigate to detail page
        const params = new URLSearchParams({ year });
        if (month) params.append('month', month);
        router.push(`/admin/dashboard/${supplier.supplier_id}?${params.toString()}`);
    };

    const getRankIcon = (index) => {
        if (index === 0) return <Award className="text-yellow-500" size={24} />;
        if (index === 1) return <Award className="text-slate-400" size={24} />;
        if (index === 2) return <Award className="text-amber-700" size={24} />;
        return <span className="text-slate-400 font-bold w-6 text-center">{index + 1}</span>;
    };

    const getScoreColor = (score) => {
        if (score >= 95) return 'bg-emerald-500';
        if (score >= 80) return 'bg-amber-400';
        return 'bg-red-500';
    };

    return (
        <div className="min-h-screen bg-slate-50 p-8 pb-20 relative">
            {/* Header */}
            <div className="flex justify-between items-end mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-3">
                        <BarChart2 className="text-fuji-blue" /> Supplier Performance (OTIF)
                    </h1>
                    <p className="text-slate-500 mt-2">
                        Tracking On-Time In-Full performance for {year} {month ? `/ ${MONTHS.find(m => m.value == month)?.label}` : '(Full Year)'}
                    </p>
                </div>

                <div className="flex gap-4">
                    <select
                        value={month}
                        onChange={e => setMonth(e.target.value)}
                        className="p-3 border rounded-xl bg-white shadow-sm font-medium text-slate-700 w-40"
                    >
                        <option value="">All Months</option>
                        {MONTHS.map(m => (
                            <option key={m.value} value={m.value}>{m.label}</option>
                        ))}
                    </select>

                    <select
                        value={year}
                        onChange={e => setYear(e.target.value)}
                        className="p-3 border rounded-xl bg-white shadow-sm font-bold text-fuji-blue"
                    >
                        <option value="2025">2025</option>
                        <option value="2026">2026</option>
                        <option value="2027">2027</option>
                    </select>
                </div>
            </div>

            {/* Top Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
                    <div className="p-4 bg-emerald-100 rounded-xl text-emerald-600">
                        <Award size={32} />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-slate-400 uppercase tracking-wider">Top Performer</p>
                        <h3 className="text-xl font-bold text-slate-800">{stats[0]?.supplier_name || '-'}</h3>
                        {stats[0] && <p className="text-sm text-emerald-600 font-bold">{stats[0].otif_pct}% OTIF</p>}
                    </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
                    <div className="p-4 bg-blue-100 rounded-xl text-blue-600">
                        <TrendingUp size={32} />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-slate-400 uppercase tracking-wider">Avg. OTIF</p>
                        <h3 className="text-2xl font-bold text-slate-800">
                            {stats.length > 0
                                ? (stats.reduce((acc, curr) => acc + parseFloat(curr.otif_pct), 0) / stats.length).toFixed(1)
                                : 0}%
                        </h3>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
                    <div className="p-4 bg-amber-100 rounded-xl text-amber-600">
                        <AlertTriangle size={32} />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-slate-400 uppercase tracking-wider">Total Deliveries</p>
                        <h3 className="text-2xl font-bold text-slate-800">
                            {stats.reduce((acc, curr) => acc + parseInt(curr.total_bookings), 0)}
                        </h3>
                    </div>
                </div>
            </div>

            {/* Leaderboard Table (Always Full Width) */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                    <h2 className="text-lg font-bold text-slate-800">Supplier Rankings</h2>
                    <div className="text-sm text-slate-400 italic">* OTIF = On-Time AND In-Full</div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 text-slate-500 font-semibold text-sm">
                            <tr>
                                <th className="p-5 w-16 text-center">Rank</th>
                                <th className="p-5">Supplier</th>
                                <th className="p-5 text-center">Deliveries</th>
                                <th className="p-5 w-1/4">OTIF % (Main KPI)</th>
                                <th className="p-5 w-1/5">On-Time %</th>
                                <th className="p-5 w-1/5">In-Full %</th>
                                <th className="p-5"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan={7} className="p-8 text-center text-slate-400">Loading performance data...</td></tr>
                            ) : stats.length === 0 ? (
                                <tr><td colSpan={7} className="p-8 text-center text-slate-400">No data found for this period.</td></tr>
                            ) : (
                                stats.map((row, idx) => (
                                    <tr key={row.supplier_id} onClick={() => handleSupplierClick(row)} className="hover:bg-slate-50 transition-colors cursor-pointer group">
                                        <td className="p-5 text-center">
                                            <div className="flex justify-center items-center">{getRankIcon(idx)}</div>
                                        </td>
                                        <td className="p-5">
                                            <div className="font-bold text-slate-800 text-lg">{row.supplier_name}</div>
                                            <div className="text-xs text-slate-400 font-mono">ID: {row.supplier_id.slice(0, 8)}</div>
                                        </td>
                                        <td className="p-5 text-center font-bold text-slate-600 text-lg">
                                            {row.total_bookings}
                                        </td>
                                        <td className="p-5">
                                            <div className="flex items-center gap-3">
                                                <div className="text-2xl font-black text-slate-800 w-16">{row.otif_pct}%</div>
                                                <div className="h-3 flex-1 bg-slate-100 rounded-full overflow-hidden">
                                                    <div
                                                        className={`h-full ${getScoreColor(row.otif_pct)}`}
                                                        style={{ width: `${row.otif_pct}%` }}
                                                    ></div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-5">
                                            <div className="flex flex-col gap-1">
                                                <div className="flex justify-between text-xs font-bold text-slate-500">
                                                    <span>{row.on_time_pct}%</span>
                                                    <span>{row.on_time_count}/{row.total_bookings}</span>
                                                </div>
                                                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                                    <div className={`h-full bg-blue-500`} style={{ width: `${row.on_time_pct}%` }}></div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-5">
                                            <div className="flex flex-col gap-1">
                                                <div className="flex justify-between text-xs font-bold text-slate-500">
                                                    <span>{row.in_full_pct}%</span>
                                                    <span>{row.in_full_count}/{row.total_bookings}</span>
                                                </div>
                                                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                                    <div className={`h-full bg-purple-500`} style={{ width: `${row.in_full_pct}%` }}></div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-5 text-slate-400">
                                            <ChevronRight size={20} className="transform group-hover:translate-x-1 transition-transform" />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
