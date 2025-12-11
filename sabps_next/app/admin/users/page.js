'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatDate } from '@/lib/format';
import { Users, UserPlus, Edit, Trash2, Shield, Search } from 'lucide-react';

export default function UsersPage() {
    const [users, setUsers] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [formData, setFormData] = useState({
        username: '',
        password: '',
        role: 'supplier',
        supplier_id: ''
    });
    const [editingId, setEditingId] = useState(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        fetchUsers();
        fetchSuppliers();
    }, []);

    const fetchUsers = async () => {
        try {
            const res = await fetch('/api/admin/users');
            const data = await res.json();
            if (Array.isArray(data)) {
                setUsers(data);
            } else {
                console.error('Failed to fetch users:', data);
                setUsers([]);
            }
        } catch (error) {
            console.error('Error fetching users:', error);
            setUsers([]);
        }
    };

    const fetchSuppliers = async () => {
        try {
            const res = await fetch('/api/admin/suppliers');
            const data = await res.json();
            if (Array.isArray(data)) {
                setSuppliers(data);
            } else {
                console.error('Failed to fetch suppliers:', data);
                setSuppliers([]);
            }
        } catch (error) {
            console.error('Error fetching suppliers:', error);
            setSuppliers([]);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const url = editingId ? `/api/admin/users/${editingId}` : '/api/admin/users';
            const method = editingId ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            if (res.ok) {
                setFormData({ username: '', password: '', role: 'supplier', supplier_id: '' });
                setEditingId(null);
                setIsEditModalOpen(false);
                fetchUsers();
            } else {
                alert('Failed to save user');
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (user) => {
        setFormData({
            username: user.username,
            password: '', // Don't show hash, empty means no change
            role: user.role,
            supplier_id: user.supplier_id || ''
        });
        setEditingId(user.id);
        setIsEditModalOpen(true);
    };

    const handleCancel = () => {
        setFormData({ username: '', password: '', role: 'supplier', supplier_id: '' });
        setEditingId(null);
        setIsEditModalOpen(false);
    };

    const [deleteUser, setDeleteUser] = useState(null);

    const handleDelete = (user) => {
        setDeleteUser(user);
    };

    const confirmDelete = async () => {
        if (!deleteUser) return;
        await fetch(`/api/admin/users/${deleteUser.id}`, { method: 'DELETE' });
        setDeleteUser(null);
        fetchUsers();
    };

    return (
        <div className="flex flex-col h-full bg-fuji-bg">
            <header className="mb-6 flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-fuji-blue flex items-center gap-2">
                        <div className="p-2 bg-white rounded-lg shadow-sm border border-slate-200">
                            <Users size={24} className="text-fuji-red" />
                        </div>
                        User Management
                    </h1>
                    <p className="text-slate-500 text-sm mt-1 ml-14">Create and manage system users and roles</p>
                </div>
                <button
                    onClick={() => {
                        setEditingId(null);
                        setFormData({ username: '', password: '', role: 'supplier', supplier_id: '' });
                        setIsEditModalOpen(true);
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-fuji-blue text-white rounded-lg font-bold hover:bg-blue-700 shadow-md transition-all"
                >
                    <UserPlus size={18} /> Add User
                </button>
            </header>

            {/* Search Bar */}
            <div className="mb-4 flex items-center gap-2 bg-white p-3 rounded-xl shadow-sm border border-slate-200">
                <Search size={20} className="text-slate-400" />
                <input
                    type="text"
                    placeholder="Search users..."
                    className="flex-1 outline-none text-sm text-slate-700 placeholder-slate-400"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>

            {/* List */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex-1 flex flex-col">
                <div className="overflow-auto flex-1">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200 sticky top-0 z-10">
                            <tr>
                                <th className="p-4">Username</th>
                                <th className="p-4">Role</th>
                                <th className="p-4">Linked Supplier</th>
                                <th className="p-4">Created At</th>
                                <th className="p-4 text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {Array.isArray(users) && users
                                .filter(u => u.username.toLowerCase().includes(searchTerm.toLowerCase()))
                                .map(u => (
                                    <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="p-4 font-medium text-slate-800 flex items-center gap-2">
                                            <div className={`w-2 h-2 rounded-full ${u.role === 'admin' ? 'bg-purple-500' : 'bg-blue-500'}`}></div>
                                            {u.username}
                                        </td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded text-xs font-bold uppercase flex items-center gap-1 w-fit ${u.role === 'admin' ? 'bg-purple-100 text-purple-800' :
                                                u.role === 'warehouse' ? 'bg-orange-100 text-orange-800' :
                                                    'bg-blue-100 text-blue-800'
                                                }`}>
                                                {u.role === 'admin' && <Shield size={10} />}
                                                {u.role}
                                            </span>
                                        </td>
                                        <td className="p-4 text-slate-600 font-mono text-xs">{u.supplier_name || <span className="text-slate-300">-</span>}</td>
                                        <td className="p-4 text-slate-500" suppressHydrationWarning>{formatDate(u.created_at)}</td>
                                        <td className="p-4 text-center">
                                            <div className="flex justify-center gap-2">
                                                <button
                                                    onClick={() => handleEdit(u)}
                                                    className="p-2 rounded-lg hover:bg-blue-50 text-blue-600 transition-colors"
                                                    title="Edit"
                                                >
                                                    <Edit size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(u)}
                                                    className="p-2 rounded-lg hover:bg-red-50 text-red-600 transition-colors"
                                                    title="Delete"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create/Edit Modal */}
            {isEditModalOpen && (
                <div className="fixed inset-0 bg-fuji-charcoal/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in">
                    <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl w-full max-w-2xl p-6 m-4 animate-in zoom-in-95 border-t-4 border-fuji-blue">
                        <h2 className="text-xl font-bold text-fuji-charcoal mb-6 flex items-center gap-2 pb-4 border-b border-slate-100">
                            {editingId ? <><Edit size={20} className="text-fuji-blue" /> Edit User</> : <><UserPlus size={20} className="text-fuji-blue" /> Create New User</>}
                        </h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 mb-1">Username</label>
                                <input
                                    type="text"
                                    required
                                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={formData.username}
                                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 mb-1">
                                    {editingId ? 'New Password (Optional)' : 'Password'}
                                </label>
                                <input
                                    type="password"
                                    required={!editingId}
                                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 mb-1">Role</label>
                                <select
                                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={formData.role}
                                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                >
                                    <option value="supplier">Supplier</option>
                                    <option value="admin">Admin</option>
                                    <option value="warehouse">Warehouse</option>
                                    <option value="purchase">Purchase</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 mb-1">Link Supplier (If Supplier Role)</label>
                                <select
                                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none disabled:bg-slate-100 disabled:text-slate-400"
                                    value={formData.supplier_id}
                                    onChange={(e) => setFormData({ ...formData, supplier_id: e.target.value })}
                                    disabled={formData.role !== 'supplier'}
                                >
                                    <option value="">-- No Link --</option>
                                    {Array.isArray(suppliers) && suppliers.map(s => (
                                        <option key={s.id} value={s.id}>{s.name}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="flex gap-3 mt-8 pt-4 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={handleCancel}
                                className="flex-1 py-2.5 text-fuji-grey hover:bg-slate-50 rounded font-bold border border-slate-200 transition-colors uppercase tracking-wider text-sm"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="flex-1 py-2.5 bg-fuji-blue text-white rounded font-bold hover:bg-blue-700 shadow-md uppercase tracking-wider text-sm transition-transform active:scale-95"
                            >
                                {loading ? 'Saving...' : (editingId ? 'Update' : 'Create User')}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteUser && (
                <div className="fixed inset-0 bg-fuji-charcoal/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 m-4 animate-in zoom-in-95 border-t-4 border-fuji-red">
                        <h2 className="text-xl font-bold text-fuji-red mb-4 flex items-center gap-2"><Trash2 size={24} /> Confirm Deletion</h2>
                        <p className="text-slate-700 mb-6 font-medium">
                            Are you sure you want to delete user <strong>{deleteUser.username}</strong>?
                            <br /><br />
                            <span className="text-xs text-slate-500">This action cannot be undone.</span>
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setDeleteUser(null)}
                                className="flex-1 py-2 text-slate-600 font-bold hover:bg-slate-100 rounded-lg transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDelete}
                                className="flex-1 py-2 bg-fuji-red text-white font-bold rounded-lg hover:bg-red-700 shadow-lg transition-all uppercase tracking-wider text-sm"
                            >
                                Delete User
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
