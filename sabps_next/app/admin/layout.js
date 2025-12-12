'use client';

import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ScanLine, CalendarClock, FolderKanban, Building2, Package, Users, LogOut, LayoutDashboard } from 'lucide-react';

export default function AdminLayout({ children }) {
    const { user, logout, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading && (!user || user.role !== 'admin')) {
            router.push('/login');
        }
    }, [user, loading, router]);

    if (loading || !user) return <div className="p-8">Loading Admin...</div>;

    return (
        <div className="min-h-screen flex bg-gray-100">
            {/* Sidebar */}
            <aside className="w-64 bg-fuji-blue text-white flex-shrink-0 shadow-xl z-20 flex flex-col">
                <div className="p-6 border-b border-white/10 bg-white/5">
                    <h1 className="text-xl font-bold tracking-tight">SABPS Admin</h1>
                    <p className="text-xs text-white/60 mt-1 font-light tracking-wide">Fuji Seal Packaging</p>
                    <p className="text-xs text-white/40 mt-4 uppercase tracking-wider font-semibold opacity-70">User: {user.username}</p>
                </div>
                <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
                    {/* 0. Dashboard (New) */}
                    <Link href="/admin/dashboard" className="flex items-center gap-3 py-3 px-4 rounded-lg bg-white/5 hover:bg-white/10 text-white shadow-sm border border-white/5 transition-all font-bold mb-4 group">
                        <LayoutDashboard size={20} className="text-emerald-400 group-hover:scale-110 transition-transform" />
                        <span>DASHBOARD</span>
                    </Link>

                    {/* 1. SCAN (Most Frequent) */}
                    <Link href="/admin/scan" className="flex items-center gap-3 py-3 px-4 rounded-lg bg-fuji-red/90 hover:bg-fuji-red text-white shadow-md transition-all font-medium mb-4 group">
                        <ScanLine size={20} className="group-hover:scale-110 transition-transform" />
                        <span>SCAN QR</span>
                    </Link>

                    {/* 2. Schedule */}
                    <Link href="/admin/schedule" className="flex items-center gap-3 py-2.5 px-4 rounded text-white/80 hover:bg-white/10 hover:text-white transition-colors">
                        <CalendarClock size={20} />
                        <span>Schedule</span>
                    </Link>

                    {/* 3. Bookings */}
                    <Link href="/admin/bookings" className="flex items-center gap-3 py-2.5 px-4 rounded text-white/80 hover:bg-white/10 hover:text-white transition-colors">
                        <FolderKanban size={20} />
                        <span>Bookings</span>
                    </Link>

                    {/* 5. Items */}
                    <Link href="/admin/items" className="flex items-center gap-3 py-2.5 px-4 rounded text-white/80 hover:bg-white/10 hover:text-white transition-colors">
                        <Package size={20} />
                        <span>Items</span>
                    </Link>

                    <div className="h-px bg-white/10 my-2 mx-4"></div>

                    {/* 4. Suppliers */}
                    <Link href="/admin/suppliers" className="flex items-center gap-3 py-2.5 px-4 rounded text-white/80 hover:bg-white/10 hover:text-white transition-colors">
                        <Building2 size={20} />
                        <span>Suppliers</span>
                    </Link>

                    {/* 6. Users */}
                    <Link href="/admin/users" className="flex items-center gap-3 py-2.5 px-4 rounded text-white/80 hover:bg-white/10 hover:text-white transition-colors">
                        <Users size={20} />
                        <span>Users</span>
                    </Link>
                </nav>

                <div className="p-4 border-t border-white/10">
                    <button
                        onClick={logout}
                        className="w-full flex items-center justify-start gap-3 py-3 px-4 rounded-lg text-white/70 hover:bg-white/10 hover:text-white transition-all font-medium group"
                    >
                        <LogOut size={20} className="group-hover:translate-x-1 transition-transform" />
                        <span>Logout</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 p-8 overflow-y-auto">
                {children}
            </main>
        </div>
    );
}
