'use client';

import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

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
            <aside className="w-64 bg-gray-900 text-white flex-shrink-0">
                <div className="p-6 border-b border-gray-800">
                    <h1 className="text-xl font-bold">SABPS Admin</h1>
                    <p className="text-sm text-gray-400 mt-1">Welcome, {user.username}</p>
                </div>
                <nav className="p-4 space-y-2">
                    <Link href="/admin/suppliers" className="block py-2 px-4 rounded hover:bg-gray-800 transition-colors">
                        🏢 Suppliers
                    </Link>
                    <Link href="/admin/items" className="block py-2 px-4 rounded hover:bg-gray-800 transition-colors">
                        📦 Items
                    </Link>
                    <Link href="/admin/schedule" className="block py-2 px-4 rounded hover:bg-gray-800 transition-colors">
                        📅 Schedule
                    </Link>
                    <Link href="/admin/users" className="block py-2 px-4 rounded hover:bg-gray-800 transition-colors">
                        👥 Users
                    </Link>
                    <button
                        onClick={logout}
                        className="w-full text-left py-2 px-4 rounded hover:bg-red-900 text-red-400 mt-8 transition-colors"
                    >
                        Logout
                    </button>
                </nav>
            </aside>

            {/* Main Content */}
            <main className="flex-1 p-8 overflow-y-auto">
                {children}
            </main>
        </div>
    );
}
