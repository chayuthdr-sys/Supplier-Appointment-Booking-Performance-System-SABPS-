'use client';

import { useState, useEffect } from 'react';

export default function SuppliersPage() {
    const [suppliers, setSuppliers] = useState([]);
    const [formData, setFormData] = useState({ name: '', contact_email: '' });
    const [editingId, setEditingId] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchSuppliers();
    }, []);

    const fetchSuppliers = async () => {
        const res = await fetch('/api/admin/suppliers');
        const data = await res.json();
        setSuppliers(data);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const url = editingId ? `/api/admin/suppliers/${editingId}` : '/api/admin/suppliers';
            const method = editingId ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            if (res.ok) {
                setFormData({ name: '', contact_email: '' });
                setEditingId(null);
                fetchSuppliers();
            } else {
                alert('Failed to save supplier');
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handleEdit = (supplier) => {
        setFormData({ name: supplier.name, contact_email: supplier.contact_email });
        setEditingId(supplier.id);
    };

    const handleCancel = () => {
        setFormData({ name: '', contact_email: '' });
        setEditingId(null);
    };

    const [deleteId, setDeleteId] = useState(null);

    const handleDelete = (id) => {
        setDeleteId(id);
    };

    const confirmDelete = async () => {
        if (!deleteId) return;
        try {
            const res = await fetch(`/api/admin/suppliers/${deleteId}`, { method: 'DELETE' });
            if (res.ok) {
                setDeleteId(null);
                fetchSuppliers();
            } else {
                const data = await res.json();
                alert(`Failed to delete: ${data.error || 'Unknown error'}`);
            }
        } catch (error) {
            console.error('Delete error:', error);
            alert('Failed to delete supplier');
        }
    };

    return (
        <div>
            <h1 className="text-2xl font-bold mb-6 text-gray-800">Manage Suppliers</h1>

            {/* Create/Edit Form */}
            <div className="bg-white p-6 rounded-lg shadow mb-8">
                <h2 className="text-lg font-semibold mb-4 text-gray-700">
                    {editingId ? 'Edit Supplier' : 'Add New Supplier'}
                </h2>
                <form onSubmit={handleSubmit} className="flex gap-4 items-end">
                    <div className="flex-1">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                        <input
                            type="text"
                            required
                            className="w-full p-2 border border-gray-300 rounded text-black"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        />
                    </div>
                    <div className="flex-1">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                        <input
                            type="email"
                            required
                            className="w-full p-2 border border-gray-300 rounded text-black"
                            value={formData.contact_email}
                            onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                        />
                    </div>
                    <div className="flex gap-2">
                        <button
                            type="submit"
                            disabled={loading}
                            className={`${editingId ? 'bg-yellow-600 hover:bg-yellow-700' : 'bg-green-600 hover:bg-green-700'} text-white px-6 py-2 rounded disabled:opacity-50`}
                        >
                            {loading ? 'Saving...' : (editingId ? 'Update' : 'Add Supplier')}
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
                            <th className="p-4">Name</th>
                            <th className="p-4">Email</th>
                            <th className="p-4">Current Score</th>
                            <th className="p-4">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                        {suppliers.map(s => (
                            <tr key={s.id} className="hover:bg-gray-50 text-black">
                                <td className="p-4 font-medium">{s.name}</td>
                                <td className="p-4">{s.contact_email}</td>
                                <td className="p-4">
                                    <span className={`px-2 py-1 rounded text-xs font-bold ${s.current_otif_score >= 90 ? 'bg-green-100 text-green-800' :
                                        s.current_otif_score >= 80 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'
                                        }`}>
                                        {s.current_otif_score}%
                                    </span>
                                </td>
                                <td className="p-4 flex gap-3">
                                    <button
                                        onClick={() => handleEdit(s)}
                                        className="text-blue-600 hover:text-blue-900 text-sm font-medium"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        onClick={() => handleDelete(s.id)}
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
            {
                deleteId && (
                    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-in fade-in duration-200">
                        <div className="bg-white p-6 rounded-xl shadow-xl w-full max-w-md animate-in zoom-in-95 duration-200">
                            <h2 className="text-xl font-bold mb-4 text-red-600">⚠️ Confirm Deletion</h2>
                            <p className="text-gray-700 mb-6">
                                Are you sure you want to delete this supplier?
                                <br />
                                This action cannot be undone.
                            </p>
                            <div className="flex gap-3 justify-end">
                                <button
                                    onClick={() => setDeleteId(null)}
                                    className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg font-medium"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmDelete}
                                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium shadow-sm"
                                >
                                    Delete Supplier
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }
        </div>
    );
}
