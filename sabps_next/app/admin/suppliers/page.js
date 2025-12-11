'use client';

import { useState, useEffect } from 'react';
import { Truck, Edit, Trash2, Plus } from 'lucide-react';

export default function SuppliersPage() {
    const [suppliers, setSuppliers] = useState([]);
    const [formData, setFormData] = useState({ name: '', contact_email: '' });
    const [editingId, setEditingId] = useState(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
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
                setIsEditModalOpen(false);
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
        setIsEditModalOpen(true);
    };

    const handleCancel = () => {
        setFormData({ name: '', contact_email: '' });
        setEditingId(null);
        setIsEditModalOpen(false);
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
        <div className="flex flex-col h-full bg-fuji-bg">
            <header className="mb-6 flex justify-between items-center">
                <div>
                    <h1 className="text-2xl font-bold text-fuji-blue flex items-center gap-2">
                        <div className="p-2 bg-white rounded-lg shadow-sm border border-slate-200">
                            <Truck size={24} className="text-fuji-red" />
                        </div>
                        Manage Suppliers
                    </h1>
                    <p className="text-slate-500 text-sm mt-1 ml-14">Create and manage supplier profiles</p>
                </div>
                <button
                    onClick={() => { setEditingId(null); setFormData({ name: '', contact_email: '' }); setIsEditModalOpen(true); }}
                    className="flex items-center gap-2 px-4 py-2 bg-fuji-blue text-white rounded-lg font-bold hover:bg-blue-700 shadow-md transition-all"
                >
                    <Plus size={18} /> Add Supplier
                </button>
            </header>

            {/* List */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex-1 flex flex-col">
                <div className="overflow-auto flex-1">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200 sticky top-0 z-10">
                            <tr>
                                <th className="p-4">Name</th>
                                <th className="p-4">Email</th>
                                <th className="p-4">Current Score</th>
                                <th className="p-4 text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {suppliers.map(s => (
                                <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                                    <td className="p-4 font-medium text-slate-800">{s.name}</td>
                                    <td className="p-4 text-slate-600">{s.contact_email}</td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded text-xs font-bold ${s.current_otif_score >= 90 ? 'bg-green-100 text-green-800' :
                                            s.current_otif_score >= 80 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'
                                            }`}>
                                            {s.current_otif_score}%
                                        </span>
                                    </td>
                                    <td className="p-4 text-center">
                                        <div className="flex justify-center gap-2">
                                            <button
                                                onClick={() => handleEdit(s)}
                                                className="p-2 rounded-lg hover:bg-blue-50 text-blue-600 transition-colors"
                                                title="Edit"
                                            >
                                                <Edit size={18} />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(s.id)}
                                                className="p-2 rounded-lg hover:bg-red-50 text-red-600 transition-colors"
                                                title="Delete"
                                            >
                                                <Trash2 size={18} />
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
                    <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 m-4 animate-in zoom-in-95 border-t-4 border-fuji-blue">
                        <h2 className="text-xl font-bold text-fuji-charcoal mb-6 flex items-center gap-2 pb-4 border-b border-slate-100">
                            {editingId ? <><Edit size={20} className="text-fuji-blue" /> Edit Supplier</> : <><Plus size={20} className="text-fuji-blue" /> Add New Supplier</>}
                        </h2>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 mb-1">Name</label>
                                <input
                                    type="text"
                                    required
                                    className="w-full p-2 border border-slate-300 rounded-lg text-black focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 mb-1">Email</label>
                                <input
                                    type="email"
                                    required
                                    className="w-full p-2 border border-slate-300 rounded-lg text-black focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={formData.contact_email}
                                    onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="flex gap-3 mt-6 pt-4 border-t border-slate-100">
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
                                {loading ? 'Saving...' : (editingId ? 'Update' : 'Create Supplier')}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteId && (
                <div className="fixed inset-0 bg-fuji-charcoal/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 m-4 animate-in zoom-in-95 border-t-4 border-fuji-red">
                        <h2 className="text-xl font-bold text-fuji-red mb-4 flex items-center gap-2"><Trash2 size={24} /> Confirm Deletion</h2>
                        <p className="text-slate-700 mb-6 font-medium">
                            Are you sure you want to delete this supplier?
                            <br /><br />
                            <span className="text-xs text-slate-500">This action cannot be undone.</span>
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setDeleteId(null)}
                                className="flex-1 py-2 text-slate-600 font-bold hover:bg-slate-100 rounded-lg transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDelete}
                                className="flex-1 py-2 bg-fuji-red text-white font-bold rounded-lg hover:bg-red-700 shadow-lg transition-all uppercase tracking-wider text-sm"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
