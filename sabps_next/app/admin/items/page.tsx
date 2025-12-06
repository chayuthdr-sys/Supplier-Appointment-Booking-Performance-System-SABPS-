'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';

interface Item {
    id: string;
    po_number: string;
    product_name: string;
    quantity: number;
    unit: string;
    pallet_qty: number;
    remark: string;
    status: string;
    created_at: string;
    supplier_id: string;
}

export default function AdminItemManagement() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();
    const [items, setItems] = useState<Item[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [filter, setFilter] = useState('');

    useEffect(() => {
        if (!authLoading && !user) {
            router.push('/login');
            return;
        }
        if (user?.role !== 'admin') {
            router.push('/'); // Redirect if not admin
            return;
        }
        fetchItems();
    }, [user, authLoading, filter]);

    const fetchItems = async () => {
        setLoading(true);
        try {
            // Fetch items with status filter if selected
            let url = '/api/items';
            if (filter) {
                url += `?status=${filter}`;
            }
            const res = await fetch(url);
            const data = await res.json();
            setItems(data);
        } catch (error) {
            console.error('Failed to fetch items', error);
        } finally {
            setLoading(false);
        }
    };

    const filteredItems = items.filter(item =>
    (item.po_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.product_name.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const [editingItem, setEditingItem] = useState<Item | null>(null);
    const [editForm, setEditForm] = useState({
        po_number: '',
        product_name: '',
        quantity: 0,
        unit: 'PCS',
        pallet_qty: 0,
        remark: ''
    });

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
    };

    const handleUpdateItem = async () => {
        if (!editingItem) return;
        try {
            const res = await fetch(`/api/items/${editingItem.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...editForm, user_role: 'admin' })
            });
            if (res.ok) {
                alert('Item updated successfully');
                setEditingItem(null);
                fetchItems();
            } else {
                const data = await res.json();
                alert(`Error: ${data.error}`);
            }
        } catch (error) {
            console.error('Update failed', error);
            alert('Update failed');
        }
    };

    const [deleteItem, setDeleteItem] = useState<Item | null>(null);

    const handleDeleteClick = (item: Item) => {
        setDeleteItem(item);
    };

    const confirmDelete = async () => {
        if (!deleteItem) return;

        try {
            console.log(`[DELETE ITEM Request] URL: /api/items/${deleteItem.id}?user_role=admin`);
            const res = await fetch(`/api/items/${deleteItem.id}?user_role=admin`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' }
            });

            console.log(`[DELETE ITEM Response] Status: ${res.status}`);

            if (res.ok) {
                // Use a simple alert for success feedback, or could be a toast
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
        <div className="min-h-screen bg-slate-50 p-8 font-sans text-slate-900">
            <div className="max-w-7xl mx-auto">
                <header className="mb-8 flex justify-between items-center">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900">🛡️ Admin Item Management</h1>
                        <p className="text-slate-500">Manage all supplier items and override statuses.</p>
                    </div>
                </header>

                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                        <select
                            className="p-2 border rounded-lg w-48"
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                        >
                            <option value="">All Statuses</option>
                            <option value="DRAFT">Draft</option>
                            <option value="ATTACHED_TO_BOOKING">Attached</option>
                            <option value="BOOKED">Booked</option>
                        </select>
                        <input
                            type="text"
                            placeholder="Search PO, Product..."
                            className="p-2 border rounded-lg w-64"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        <button onClick={fetchItems} className="text-blue-600 font-bold hover:underline">Refresh</button>
                    </div>
                    <table className="w-full text-left">
                        <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                            <tr>
                                <th className="p-4">PO Number</th>
                                <th className="p-4">Product</th>
                                <th className="p-4">Qty</th>
                                <th className="p-4">Status</th>
                                <th className="p-4">Supplier ID</th>
                                <th className="p-4 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredItems.map(item => (
                                <tr key={item.id} className="hover:bg-slate-50">
                                    <td className="p-4 font-medium">{item.po_number}</td>
                                    <td className="p-4">{item.product_name}</td>
                                    <td className="p-4">{item.quantity} {item.unit}</td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded-full text-xs font-bold
                                            ${item.status === 'DRAFT' ? 'bg-amber-100 text-amber-800' :
                                                item.status === 'ATTACHED_TO_BOOKING' ? 'bg-blue-100 text-blue-800' :
                                                    'bg-green-100 text-green-800'}`}>
                                            {item.status}
                                        </span>
                                    </td>
                                    <td className="p-4 text-xs text-slate-400 font-mono">{item.supplier_id.substring(0, 8)}...</td>
                                    <td className="p-4 text-right">
                                        <button
                                            onClick={() => handleEditClick(item)}
                                            className="text-blue-600 hover:text-blue-800 font-medium text-sm"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            onClick={() => handleDeleteClick(item)}
                                            className="text-red-600 hover:text-red-800 font-medium text-sm ml-4"
                                        >
                                            Delete
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Delete Confirmation Modal */}
            {deleteItem && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-in fade-in duration-200">
                    <div className="bg-white p-6 rounded-xl shadow-xl w-full max-w-md animate-in zoom-in-95 duration-200">
                        <h2 className="text-xl font-bold mb-4 text-red-600">⚠️ Confirm Deletion</h2>
                        <p className="text-slate-700 mb-4">
                            Are you sure you want to delete item <strong>{deleteItem.po_number}</strong>?
                        </p>
                        {deleteItem.status !== 'DRAFT' && (
                            <div className="bg-red-50 border border-red-100 p-3 rounded-lg mb-6 text-sm text-red-800">
                                <strong>Warning:</strong> This item is currently <strong>{deleteItem.status}</strong>.
                                Deleting it will remove it from any associated bookings.
                            </div>
                        )}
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
            )}
            {/* Edit Modal */}
            {editingItem && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-xl shadow-xl w-full max-w-md">
                        <h2 className="text-xl font-bold mb-4">Edit Item (Admin Override)</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700">PO Number</label>
                                <input
                                    type="text"
                                    className="w-full p-2 border rounded-lg"
                                    value={editForm.po_number}
                                    onChange={(e) => setEditForm({ ...editForm, po_number: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700">Product Name</label>
                                <input
                                    type="text"
                                    className="w-full p-2 border rounded-lg"
                                    value={editForm.product_name}
                                    onChange={(e) => setEditForm({ ...editForm, product_name: e.target.value })}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700">Quantity</label>
                                    <input
                                        type="number"
                                        className="w-full p-2 border rounded-lg"
                                        value={editForm.quantity}
                                        onChange={(e) => setEditForm({ ...editForm, quantity: parseInt(e.target.value) })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700">Unit</label>
                                    <select
                                        className="w-full p-2 border rounded-lg"
                                        value={editForm.unit}
                                        onChange={(e) => setEditForm({ ...editForm, unit: e.target.value })}
                                    >
                                        <option value="PCS">PCS</option>
                                        <option value="BOX">BOX</option>
                                        <option value="PALLET">PALLET</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700">Pallet Qty</label>
                                <input
                                    type="number"
                                    className="w-full p-2 border rounded-lg"
                                    value={editForm.pallet_qty}
                                    onChange={(e) => setEditForm({ ...editForm, pallet_qty: parseInt(e.target.value) })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700">Remark</label>
                                <textarea
                                    className="w-full p-2 border rounded-lg"
                                    value={editForm.remark}
                                    onChange={(e) => setEditForm({ ...editForm, remark: e.target.value })}
                                />
                            </div>
                        </div>
                        <div className="mt-6 flex gap-3">
                            <button
                                onClick={() => setEditingItem(null)}
                                className="flex-1 py-2 text-slate-600 hover:bg-slate-100 rounded-lg"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleUpdateItem}
                                className="flex-1 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                            >
                                Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
