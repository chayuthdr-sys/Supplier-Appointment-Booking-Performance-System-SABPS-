'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatDate } from '@/lib/format';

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
    const [loading, setLoading] = useState(false);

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
    };

    const handleCancel = () => {
        setFormData({ username: '', password: '', role: 'supplier', supplier_id: '' });
        setEditingId(null);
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
        <div>
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold text-gray-800">Manage Users (Admin Rights)</h1>
            </div>

            {/* Create/Edit Form */}
            <div className="bg-white p-6 rounded-lg shadow mb-8">
                <h2 className="text-lg font-semibold mb-4 text-gray-700">
                    {editingId ? 'Edit User' : 'Add New User'}
                </h2>
                <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
                        <input
                            type="text"
                            required
                            disabled={!!editingId} // Username usually immutable or handled carefully
                            className="w-full p-2 border border-gray-300 rounded text-black disabled:bg-gray-100"
                            value={formData.username}
                            onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            {editingId ? 'New Password (Optional)' : 'Password'}
                        </label>
                        <input
                            type="password"
                            required={!editingId}
                            className="w-full p-2 border border-gray-300 rounded text-black"
                            value={formData.password}
                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                        <select
                            className="w-full p-2 border border-gray-300 rounded text-black"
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
                        <label className="block text-sm font-medium text-gray-700 mb-1">Link Supplier</label>
                        <select
                            className="w-full p-2 border border-gray-300 rounded text-black"
                            value={formData.supplier_id}
                            onChange={(e) => setFormData({ ...formData, supplier_id: e.target.value })}
                            disabled={formData.role !== 'supplier'}
                        >
                            <option value="">-- None --</option>
                            {Array.isArray(suppliers) && suppliers.map(s => (
                                <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                        </select>
                    </div>
                    <div className="flex gap-2">
                        <button
                            type="submit"
                            disabled={loading}
                            className={`${editingId ? 'bg-yellow-600 hover:bg-yellow-700' : 'bg-blue-600 hover:bg-blue-700'} text-white px-4 py-2 rounded disabled:opacity-50`}
                        >
                            {loading ? 'Saving...' : (editingId ? 'Update' : 'Add User')}
                        </button>
                        {editingId && (
                            <button
                                type="button"
                                onClick={handleCancel}
                                className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
                            >
                                Cancel
                            </button>
                        )}
                    </div>
                </form>
            </div>

            {/* List */}
            <div className="bg-white rounded-lg shadow overflow-hidden">
                <table className="w-full text-left">
                    <thead className="bg-gray-100 text-gray-600 uppercase text-sm">
                        <tr>
                            <th className="p-4">Username</th>
                            <th className="p-4">Role</th>
                            <th className="p-4">Linked Supplier</th>
                            <th className="p-4">Created At</th>
                            <th className="p-4">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                        {Array.isArray(users) && users.map(u => (
                            <tr key={u.id} className="hover:bg-gray-50 text-black">
                                <td className="p-4 font-medium">{u.username}</td>
                                <td className="p-4">
                                    <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${u.role === 'admin' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                                        }`}>
                                        {u.role}
                                    </span>
                                </td>
                                <td className="p-4 text-gray-600">{u.supplier_name || '-'}</td>
                                <td className="p-4 text-sm text-gray-500" suppressHydrationWarning>{formatDate(u.created_at)}</td>
                                <td className="p-4 flex gap-3">
                                    <button
                                        onClick={() => handleEdit(u)}
                                        className="text-blue-600 hover:text-blue-900 text-sm font-medium"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        onClick={() => handleDelete(u)}
                                        className="text-red-600 hover:text-red-900 text-sm font-medium"
                                    >
                                        Delete
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Delete Confirmation Modal */}
            {deleteUser && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-sm">
                        <h2 className="text-lg font-bold text-red-600 mb-4">Confirm Delete</h2>
                        <p className="text-gray-700 mb-6">
                            Are you sure you want to delete user <strong>{deleteUser.username}</strong>?
                        </p>
                        <div className="flex gap-3 justify-end">
                            <button
                                onClick={() => setDeleteUser(null)}
                                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDelete}
                                className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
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
