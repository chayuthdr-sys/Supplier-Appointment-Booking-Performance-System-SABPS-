'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { Package, Search, Edit, Trash2, Filter } from 'lucide-react';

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
        <div className="flex flex-col h-full bg-fuji-bg p-8 font-sans text-slate-900">
            <div className="max-w-7xl mx-auto w-full">
                <header className="mb-8 flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-bold text-fuji-blue flex items-center gap-2">
                            <div className="p-2 bg-white rounded-lg shadow-sm border border-slate-200">
                                <Package size={24} className="text-fuji-red" />
                            </div>
                            Admin Item Management
                        </h1>
                        <p className="text-slate-500 text-sm mt-1 ml-14">Manage all supplier items and override statuses.</p>
                    </div>
                    <button onClick={fetchItems} className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-fuji-blue font-bold hover:bg-slate-50 hover:border-fuji-blue transition-all shadow-sm">
                        Refresh
                    </button>
                </header>

                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="p-6 border-b border-slate-100 flex justify-between items-center gap-4">
                        <div className="flex items-center gap-2 flex-1">
                            <div className="relative flex-1 max-w-sm">
                                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Search PO, Product..."
                                    className="p-2 pl-10 border border-slate-200 rounded-lg w-full text-sm focus:ring-2 focus:ring-blue-100 outline-none"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                            <div className="relative">
                                <Filter size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <select
                                    className="p-2 pl-9 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white transition-colors cursor-pointer"
                                    value={filter}
                                    onChange={(e) => setFilter(e.target.value)}
                                >
                                    <option value="">All Statuses</option>
                                    <option value="DRAFT">Draft</option>
                                    <option value="ATTACHED_TO_BOOKING">Attached</option>
                                    <option value="BOOKED">Booked</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-semibold">
                                <tr>
                                    <th className="p-4">PO Number</th>
                                    <th className="p-4">Product</th>
                                    <th className="p-4">Qty</th>
                                    <th className="p-4">Status</th>
                                    <th className="p-4">Supplier ID</th>
                                    <th className="p-4 text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {filteredItems.map(item => (
                                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                                        <td className="p-4 font-mono font-medium text-fuji-blue">{item.po_number}</td>
                                        <td className="p-4 font-medium text-slate-700">{item.product_name}</td>
                                        <td className="p-4 text-slate-600">{item.quantity} {item.unit}</td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded-full text-xs font-bold
                                                ${item.status === 'DRAFT' ? 'bg-amber-100 text-amber-800' :
                                                    item.status === 'ATTACHED_TO_BOOKING' ? 'bg-blue-100 text-blue-800' :
                                                        'bg-green-100 text-green-800'}`}>
                                                {item.status}
                                            </span>
                                        </td>
                                        <td className="p-4 text-xs text-slate-400 font-mono">{item.supplier_id.substring(0, 8)}...</td>
                                        <td className="p-4 text-center">
                                            <div className="flex justify-center gap-2">
                                                <button
                                                    onClick={() => handleEditClick(item)}
                                                    className="p-2 rounded-lg hover:bg-blue-50 text-blue-600 transition-colors"
                                                    title="Edit"
                                                >
                                                    <Edit size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteClick(item)}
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
            </div>

            {/* Delete Confirmation Modal */}
            {deleteItem && (
                <div className="fixed inset-0 bg-fuji-charcoal/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
                    <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-md animate-in zoom-in-95 duration-200 border-t-4 border-fuji-red">
                        <h2 className="text-xl font-bold mb-4 text-fuji-red flex items-center gap-2">
                            <Trash2 size={24} /> Confirm Deletion
                        </h2>
                        <p className="text-slate-700 mb-4 font-medium">
                            Are you sure you want to delete item <strong>{deleteItem.po_number}</strong>?
                        </p>
                        {deleteItem.status !== 'DRAFT' && (
                            <div className="bg-red-50 border border-red-100 p-3 rounded-lg mb-6 text-sm text-red-800">
                                <strong>Warning:</strong> This item is currently <strong>{deleteItem.status}</strong>.
                                Deleting it will remove it from any associated bookings.
                            </div>
                        )}
                        <div className="flex gap-3 justify-end mt-4">
                            <button
                                onClick={() => setDeleteItem(null)}
                                className="flex-1 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-bold transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDelete}
                                className="flex-1 py-2 bg-fuji-red text-white rounded-lg hover:bg-red-700 font-bold shadow-lg transition-transform active:scale-95 uppercase tracking-wider text-sm"
                            >
                                Delete Item
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Edit Modal */}
            {editingItem && (
                <div className="fixed inset-0 bg-fuji-charcoal/50 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in">
                    <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-md animate-in zoom-in-95 border-t-4 border-fuji-blue">
                        <h2 className="text-xl font-bold mb-6 text-fuji-charcoal flex items-center gap-2 pb-4 border-b border-slate-100">
                            <Edit size={20} className="text-fuji-blue" /> Edit Item <span className="text-xs font-normal text-slate-400 bg-slate-100 px-2 py-1 rounded ml-auto">Admin Override</span>
                        </h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 mb-1">PO Number</label>
                                <input
                                    type="text"
                                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={editForm.po_number}
                                    onChange={(e) => setEditForm({ ...editForm, po_number: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 mb-1">Product Name</label>
                                <input
                                    type="text"
                                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={editForm.product_name}
                                    onChange={(e) => setEditForm({ ...editForm, product_name: e.target.value })}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 mb-1">Quantity</label>
                                    <input
                                        type="number"
                                        className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                        value={editForm.quantity}
                                        onChange={(e) => setEditForm({ ...editForm, quantity: parseInt(e.target.value) })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 mb-1">Unit</label>
                                    <select
                                        className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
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
                                <label className="block text-xs font-bold text-slate-500 mb-1">Pallet Qty</label>
                                <input
                                    type="number"
                                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={editForm.pallet_qty}
                                    onChange={(e) => setEditForm({ ...editForm, pallet_qty: parseInt(e.target.value) })}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 mb-1">Remark</label>
                                <textarea
                                    className="w-full p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                    value={editForm.remark}
                                    onChange={(e) => setEditForm({ ...editForm, remark: e.target.value })}
                                />
                            </div>
                        </div>
                        <div className="mt-8 flex gap-3 pt-4 border-t border-slate-100">
                            <button
                                onClick={() => setEditingItem(null)}
                                className="flex-1 py-2.5 text-fuji-grey hover:bg-slate-50 rounded font-bold border border-slate-200 transition-colors uppercase tracking-wider text-sm"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleUpdateItem}
                                className="flex-1 py-2.5 bg-fuji-blue text-white rounded font-bold hover:bg-blue-700 shadow-md uppercase tracking-wider text-sm transition-transform active:scale-95"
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
