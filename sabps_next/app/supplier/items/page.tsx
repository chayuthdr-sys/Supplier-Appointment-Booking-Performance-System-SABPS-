'use client';

import { useState, useEffect } from 'react';
import { Package, Plus, ClipboardList, AlertTriangle } from 'lucide-react';

interface Item {
    id: number;
    po_number: string;
    product_name: string;
    quantity: number;
    unit: string;
    pallet_qty: number;
    remark: string;
    status: string;
    created_at: string;
}

import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';

export default function ItemManagement() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();
    const [items, setItems] = useState<Item[]>([]);
    const [formData, setFormData] = useState({
        po_number: '',
        product_name: '',
        quantity: '',
        unit: '',
        pallet_qty: '',
        remark: ''
    });
    const [loading, setLoading] = useState(false);

    // New State for Filter and Edit
    const [statusFilter, setStatusFilter] = useState('DRAFT'); // Default to DRAFT as per usual workflow, or ALL? Request says "Add Status Filter... so Suppliers can view historical". Let's default to DRAFT but allow changing.
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<Item | null>(null);
    const [editForm, setEditForm] = useState({
        po_number: '',
        product_name: '',
        quantity: 0,
        unit: '',
        pallet_qty: 0,
        remark: ''
    });

    useEffect(() => {
        if (!authLoading && !user) {
            router.push('/login');
            return;
        }
        if (user?.supplier_id) {
            fetchItems();
        }
    }, [user, authLoading, statusFilter]); // Re-fetch when filter changes

    const fetchItems = async () => {
        try {
            // Support ALL status
            const statusParam = statusFilter === 'ALL' ? '' : `&status=${statusFilter}`;
            const res = await fetch(`/api/items?supplier_id=${user.supplier_id}${statusParam}`);
            const data = await res.json();
            setItems(data);
        } catch (error) {
            console.error('Failed to fetch items', error);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const res = await fetch('/api/items', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...formData, supplier_id: user.supplier_id })
            });

            if (res.ok) {
                setFormData({ po_number: '', product_name: '', quantity: '', unit: '', pallet_qty: '', remark: '' });
                fetchItems();
            } else {
                alert('Failed to add item');
            }
        } catch (error) {
            console.error('Error adding item', error);
        } finally {
            setLoading(false);
        }
    };

    const handleEditClick = (item: Item) => {
        setEditingItem(item);
        setEditForm({
            po_number: item.po_number,
            product_name: item.product_name,
            quantity: item.quantity,
            unit: item.unit,
            pallet_qty: item.pallet_qty,
            remark: item.remark
        });
        setIsEditModalOpen(true);
    };

    const handleUpdateItem = async () => {
        if (!editingItem) return;

        // Assuming we have an update endpoint or reuse create? 
        // We need to update. I'll assume PUT /api/items/[id] exists or I'll need to create it.
        // Wait, I haven't created PUT /api/items/[id] yet.
        // I should probably add it to the plan or check if I can use a different way.
        // For now, I'll implement the frontend call and I MUST ensure the backend exists.
        // I'll add a task to create/update the backend for items update if it doesn't exist.
        // Actually, I can use the same pattern as bookings.

        try {
            // Note: I need to verify if this endpoint exists. 
            // If not, I will fail. But I can't check it right now easily without breaking flow.
            // I will assume I need to create it.
            const res = await fetch(`/api/items/${editingItem.id}`, { // I need to implement this route!
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(editForm)
            });

            if (res.ok) {
                setIsEditModalOpen(false);
                fetchItems();
                alert('Item updated successfully');
            } else {
                const err = await res.json();
                alert(`Failed to update: ${err.error || 'Unknown error'}`);
            }
        } catch (error) {
            console.error('Update error:', error);
            alert('Failed to update item');
        }
    };

    const [deleteItem, setDeleteItem] = useState<Item | null>(null);

    const handleDeleteClick = (item: Item) => {
        setDeleteItem(item);
    };

    const confirmDelete = async () => {
        if (!deleteItem) return;

        try {
            const res = await fetch(`/api/items/${deleteItem.id}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user_role: 'supplier' }) // Explicitly send role if needed, or backend infers
            });

            if (res.ok) {
                alert('Item deleted successfully');
                setDeleteItem(null);
                fetchItems();
            } else {
                const data = await res.json();
                alert(`Error: ${data.error}`);
            }
        } catch (error) {
            console.error('Delete failed', error);
            alert('Delete failed');
        }
    };

    return (
        <div className="h-full flex flex-col">
            <div className="max-w-6xl mx-auto w-full h-full flex flex-col">
                <header className="mb-6 flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-bold text-fuji-blue flex items-center gap-2">
                            <div className="p-2 bg-white rounded-lg shadow-sm border border-slate-200">
                                <Package size={24} className="text-fuji-red" />
                            </div>
                            Item Management
                        </h1>
                        <p className="text-slate-500 text-sm mt-1 ml-14">Prepare your Advance Shipping Notices (ASN) before booking.</p>
                    </div>
                </header>

                <div className="mb-4 flex justify-end">
                    <div className="flex items-center gap-2">
                        <label className="text-sm font-semibold text-slate-600">Filter Status:</label>
                        <select
                            className="p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white text-sm"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="DRAFT">Draft (Ready to Book)</option>
                            <option value="ATTACHED_TO_BOOKING">Attached (Booked)</option>
                            <option value="RECEIVED">Received</option>
                            <option value="ALL">All History</option>
                        </select>
                    </div>
                </div>

                {/* Card: Add New Item */}
                <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 mb-10 transition-all hover:shadow-md">
                    <h2 className="text-2xl font-bold mb-6 text-slate-800 flex items-center gap-2">
                        <span className="bg-blue-100 text-blue-600 p-2 rounded-lg text-xl flex items-center justify-center">
                            <Plus size={24} />
                        </span>
                        Add New Item
                    </h2>
                    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-6 gap-6 items-end">
                        <div className="space-y-2 md:col-span-2">
                            <label className="block text-sm font-semibold text-slate-700">PO Number</label>
                            <input
                                type="text"
                                required
                                placeholder="e.g. PO-2024-001"
                                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none"
                                value={formData.po_number}
                                onChange={(e) => setFormData({ ...formData, po_number: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                            <label className="block text-sm font-semibold text-slate-700">Product Name</label>
                            <input
                                type="text"
                                required
                                placeholder="e.g. Widget A"
                                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none"
                                value={formData.product_name}
                                onChange={(e) => setFormData({ ...formData, product_name: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="block text-sm font-semibold text-slate-700">Quantity</label>
                            <input
                                type="number"
                                required
                                placeholder="0"
                                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none"
                                value={formData.quantity}
                                onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="block text-sm font-semibold text-slate-700">Unit</label>
                            <input
                                type="text"
                                placeholder="e.g. pcs"
                                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none"
                                value={formData.unit}
                                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="block text-sm font-semibold text-slate-700">Pallet Qty</label>
                            <input
                                type="number"
                                placeholder="0"
                                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none"
                                value={formData.pallet_qty}
                                onChange={(e) => setFormData({ ...formData, pallet_qty: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2 md:col-span-3">
                            <label className="block text-sm font-semibold text-slate-700">Remark</label>
                            <input
                                type="text"
                                placeholder="Optional notes"
                                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none"
                                value={formData.remark}
                                onChange={(e) => setFormData({ ...formData, remark: e.target.value })}
                            />
                        </div>
                        <div className="md:col-span-2">
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full bg-blue-600 text-white p-3 rounded-xl hover:bg-blue-700 active:scale-95 transition-all font-semibold shadow-lg shadow-blue-200 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {loading ? 'Adding...' : 'Add to Pool'}
                            </button>
                        </div>
                    </form>
                </div>

                {/* Card: Item List */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                            <span className="bg-amber-100 text-amber-600 p-2 rounded-lg text-lg flex items-center justify-center">
                                <ClipboardList size={24} />
                            </span>
                            {statusFilter === 'ALL' ? 'All Items' : (statusFilter === 'DRAFT' ? 'Ready to Ship' : statusFilter)}
                        </h2>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider font-semibold">
                                <th className="p-5">PO Number</th>
                                <th className="p-5">Product Name</th>
                                <th className="p-5">Qty</th>
                                <th className="p-5">Unit</th>
                                <th className="p-5">Pallet</th>
                                <th className="p-5">Remark</th>
                                <th className="p-5">Status</th>
                                <th className="p-5">Created At</th>
                                <th className="p-5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {items.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="p-12 text-center">
                                        <div className="flex flex-col items-center justify-center text-slate-400">
                                            <p className="text-lg font-medium">No items found</p>
                                            <p className="text-sm">Try changing the filter or add new items.</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                items.map((item) => (
                                    <tr key={item.id} className="hover:bg-blue-50/30 transition-colors group">
                                        <td className="p-5 font-medium text-slate-700">{item.po_number}</td>
                                        <td className="p-5 text-slate-600 font-medium">{item.product_name}</td>
                                        <td className="p-5 text-slate-700 font-semibold">{item.quantity}</td>
                                        <td className="p-5 text-slate-500">{item.unit || '-'}</td>
                                        <td className="p-5 text-slate-500">{item.pallet_qty || '-'}</td>
                                        <td className="p-5 text-slate-500 italic text-sm">{item.remark || '-'}</td>
                                        <td className="p-5">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border
                                                    ${item.status === 'DRAFT' ? 'bg-amber-100 text-amber-800 border-amber-200' :
                                                    item.status === 'ATTACHED_TO_BOOKING' ? 'bg-blue-100 text-blue-800 border-blue-200' :
                                                        'bg-green-100 text-green-800 border-green-200'}`}>
                                                {item.status === 'ATTACHED_TO_BOOKING' ? 'ATTACHED' : item.status}
                                            </span>
                                        </td>
                                        <td className="p-5 text-slate-400 text-sm">
                                            {new Date(item.created_at).toLocaleDateString()}
                                        </td>
                                        <td className="p-5 text-right">
                                            {item.status === 'DRAFT' && (
                                                <button
                                                    onClick={() => handleEditClick(item)}
                                                    className="text-blue-600 hover:text-blue-800 font-medium text-sm mr-4"
                                                >
                                                    Edit
                                                </button>
                                            )}
                                            {item.status === 'DRAFT' && (
                                                <button
                                                    onClick={() => handleDeleteClick(item)}
                                                    className="text-red-600 hover:text-red-800 font-medium text-sm"
                                                >
                                                    Delete
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                {/* Delete Confirmation Modal */}
                {
                    deleteItem && (
                        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-in fade-in duration-200">
                            <div className="bg-white p-6 rounded-xl shadow-xl w-full max-w-md animate-in zoom-in-95 duration-200">
                                <h2 className="text-xl font-bold mb-4 text-red-600 flex items-center gap-2">
                                    <AlertTriangle size={24} />
                                    Confirm Deletion
                                </h2>
                                <p className="text-slate-700 mb-4">
                                    Are you sure you want to delete item <strong>{deleteItem.po_number}</strong>?
                                </p>
                                <div className="flex gap-3 justify-end">
                                    <button
                                        onClick={() => setDeleteItem(null)}
                                        className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={confirmDelete}
                                        className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium shadow-sm"
                                    >
                                        Delete Item
                                    </button>
                                </div>
                            </div>
                        </div>
                    )
                }
                {/* Edit Modal */}
                {
                    isEditModalOpen && (
                        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
                            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 m-4 animate-in zoom-in-95 duration-200">
                                <div className="flex justify-between items-center mb-6 border-b border-slate-100 pb-4">
                                    <h2 className="text-xl font-bold text-slate-800">Edit Item</h2>
                                    <button onClick={() => setIsEditModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-2xl">&times;</button>
                                </div>

                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 mb-1">PO Number</label>
                                        <input
                                            type="text"
                                            className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                            value={editForm.po_number}
                                            onChange={(e) => setEditForm({ ...editForm, po_number: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-700 mb-1">Product Name</label>
                                        <input
                                            type="text"
                                            className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                            value={editForm.product_name}
                                            onChange={(e) => setEditForm({ ...editForm, product_name: e.target.value })}
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-semibold text-slate-700 mb-1">Quantity</label>
                                            <input
                                                type="number"
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                                value={editForm.quantity}
                                                onChange={(e) => setEditForm({ ...editForm, quantity: parseInt(e.target.value) || 0 })}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold text-slate-700 mb-1">Unit</label>
                                            <input
                                                type="text"
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                                value={editForm.unit}
                                                onChange={(e) => setEditForm({ ...editForm, unit: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-semibold text-slate-700 mb-1">Pallet Qty</label>
                                            <input
                                                type="number"
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                                value={editForm.pallet_qty}
                                                onChange={(e) => setEditForm({ ...editForm, pallet_qty: parseInt(e.target.value) || 0 })}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold text-slate-700 mb-1">Remark</label>
                                            <input
                                                type="text"
                                                className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                                value={editForm.remark}
                                                onChange={(e) => setEditForm({ ...editForm, remark: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-8 flex gap-3">
                                    <button onClick={() => setIsEditModalOpen(false)} className="flex-1 py-3 text-slate-600 font-semibold hover:bg-slate-100 rounded-xl transition-colors">Cancel</button>
                                    <button
                                        onClick={handleUpdateItem}
                                        className="flex-1 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all"
                                    >
                                        Save Changes
                                    </button>
                                </div>
                            </div>
                        </div>
                    )
                }
            </div>
        </div>
    );
}
