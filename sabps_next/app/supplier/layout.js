'use client';

import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Package, CalendarClock, LogOut, LayoutDashboard } from 'lucide-react';

export default function SupplierLayout({ children }) {
    const { user, logout, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading && (!user || user.role !== 'supplier')) {
            router.push('/login');
        }
    }, [user, loading, router]);

    if (loading || !user) return <div className="p-8">Loading Supplier...</div>;

    return (
        <div className="min-h-screen flex bg-gray-100">
            {/* Sidebar */}
            <aside className="w-64 bg-fuji-blue text-white flex-shrink-0 shadow-xl z-20 flex flex-col print:hidden">
                <div className="p-6 border-b border-white/10 bg-white/5">
                    <h1 className="text-xl font-bold tracking-tight">Supplier Portal</h1>
                    <p className="text-xs text-white/60 mt-1 font-light tracking-wide">Fuji Seal Packaging</p>
                    <div className="mt-4 pt-4 border-t border-white/10">
                        <p className="text-xs text-white/60 uppercase tracking-wider font-semibold">Welcome,</p>
                        <p className="text-sm font-bold truncate">{user.username}</p>
                        {user.supplier_name && <p className="text-xs text-white/50 truncate">{user.supplier_name}</p>}
                    </div>
                </div>
                <nav className="p-3 space-y-1 flex-1 overflow-y-auto">

                    {/* Dashboard (New) */}
                    <Link href="/supplier/dashboard" className="flex items-center gap-3 py-3 px-4 rounded-lg text-white/80 hover:bg-white/10 hover:text-white transition-all font-medium mb-1 group">
                        <LayoutDashboard size={20} className="group-hover:scale-110 transition-transform" />
                        <span>Dashboard</span>
                    </Link>

                    {/* Items */}
                    <Link href="/supplier/items" className="flex items-center gap-3 py-3 px-4 rounded-lg text-white/80 hover:bg-white/10 hover:text-white transition-all font-medium mb-1 group">
                        <Package size={20} className="group-hover:scale-110 transition-transform" />
                        <span>My Items</span>
                    </Link>

                    {/* Schedule */}
                    <Link href="/supplier/book/schedule" className="flex items-center gap-3 py-3 px-4 rounded-lg text-white/80 hover:bg-white/10 hover:text-white transition-all font-medium mb-1 group">
                        <CalendarClock size={20} className="group-hover:scale-110 transition-transform" />
                        <span>Booking Schedule</span>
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
            <main className="flex-1 p-8 overflow-y-auto bg-fuji-bg">
                {children}
            </main>
        </div>
    );
}
