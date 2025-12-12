'use client';
import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { QRCodeCanvas } from 'qrcode.react';
import { Download, Printer } from 'lucide-react';
// import { jsPDF } from 'jspdf'; // Optional if we want PDF download, but Print is native.

export default function PrintBookingPage() {
    const { id } = useParams();
    const [booking, setBooking] = useState(null);
    const [items, setItems] = useState([]);
    const [supplier, setSupplier] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchData = async () => {
            try {
                // Fetch Booking
                // Using 'admin/schedule' api or similar logic? 
                // We don't have a single "get booking by id" public endpoint easily?
                // Actually `GET /api/bookings?id=...` exists? No it has `date` filter.
                // But `app/api/scan` uses ID. Let's use `app/api/scan`! It's effectively "Get Booking Detail".
                // Wait, `scan` endpoint expects `code` in body POST.

                const res = await fetch('/api/scan', {
                    method: 'POST',
                    body: JSON.stringify({ code: id })
                });

                if (!res.ok) throw new Error('Booking not found');
                const data = await res.json();

                setBooking(data.booking);
                setItems(data.items);
                setSupplier({ name: data.booking.supplier_name }); // Scan returns joined name
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [id]);

    const handlePrint = () => {
        window.print();
    };

    if (loading) return <div className="flex justify-center items-center h-screen">Loading Document...</div>;
    if (error) return <div className="flex justify-center items-center h-screen text-red-500">Error: {error}</div>;

    return (
        <div className="min-h-screen bg-slate-100 p-8 print:p-0 print:bg-white flex flex-col items-center">
            {/* Toolbar (Hidden in Print) */}
            <div className="w-full max-w-[210mm] flex justify-between items-center mb-6 print:hidden">
                <h1 className="text-2xl font-bold text-slate-800">🖨️ Booking Document</h1>
                <button
                    onClick={handlePrint}
                    className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-lg font-semibold hover:bg-blue-700 shadow-lg transition-all"
                >
                    <Printer size={20} /> Print Now
                </button>
            </div>

            {/* A4 Paper Container */}
            <div className="bg-white w-full max-w-[210mm] min-h-[297mm] p-[30mm] shadow-2xl print:shadow-none print:w-full print:max-w-none print:min-h-0 print:p-[20mm] relative">

                {/* Header */}
                <div className="border-b-2 border-slate-800 pb-6 mb-8 flex justify-between items-start">
                    <div>
                        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">DELIVERY TICKET</h1>
                        <p className="text-slate-500 mt-1 uppercase tracking-wider font-semibold">Queueing & Slot Management</p>
                    </div>
                    <div className="flex flex-col items-end">
                        <QRCodeCanvas
                            value={booking.id}
                            size={120}
                            level={"H"}
                            includeMargin={true}
                        />
                        <span className="text-xs font-mono text-slate-400 mt-1">{booking.id.split('-')[0]}...</span>
                    </div>
                </div>

                {/* Info Grid */}
                <div className="grid grid-cols-2 gap-y-6 gap-x-12 mb-10">
                    <div>
                        <p className="text-xs text-slate-500 uppercase font-bold mb-1">Booking Reference</p>
                        <p className="text-2xl font-mono font-bold text-slate-900 bg-slate-100 inline-block px-2 py-1 rounded">{booking.booking_ref}</p>
                    </div>
                    <div>
                        <p className="text-xs text-slate-500 uppercase font-bold mb-1">Status</p>
                        <p className="text-xl font-bold text-slate-900">{booking.status.toUpperCase()}</p>
                    </div>

                    <div>
                        <p className="text-xs text-slate-500 uppercase font-bold mb-1">Scheduled Date</p>
                        <p className="text-xl font-semibold text-slate-800">
                            {new Date(booking.scheduled_date).toLocaleDateString('en-GB', {
                                weekday: 'long',
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric'
                            })}
                        </p>
                    </div>
                    <div>
                        <p className="text-xs text-slate-500 uppercase font-bold mb-1">Expected Time</p>
                        <p className="text-xl font-semibold text-slate-800">{booking.expected_arrival_time.slice(0, 5)}</p>
                    </div>

                    <div>
                        <p className="text-xs text-slate-500 uppercase font-bold mb-1">Warehouse / Dock</p>
                        <p className="text-lg font-medium text-slate-800">{booking.dock_name || '-'}</p>
                    </div>

                    <div>
                        <p className="text-xs text-slate-500 uppercase font-bold mb-1">Supplier</p>
                        <p className="text-lg font-medium text-slate-800">{booking.supplier_name}</p>
                    </div>
                    <div>
                        <p className="text-xs text-slate-500 uppercase font-bold mb-1">Truck / License</p>
                        <p className="text-lg font-medium text-slate-800">{booking.truck_type} — {booking.truck_license_plate}</p>
                    </div>
                </div>

                {/* Items Table */}
                <div className="mb-12">
                    <h3 className="text-sm font-bold text-slate-900 uppercase border-b border-slate-300 pb-2 mb-4">ITEM</h3>
                    <table className="w-full text-sm">
                        <thead className="text-slate-500 border-b border-slate-200">
                            <tr>
                                <th className="text-left py-2 font-semibold">PO Number</th>
                                <th className="text-left py-2 font-semibold">Product</th>
                                <th className="text-right py-2 font-semibold">Quantity</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {items.map(item => (
                                <tr key={item.id}>
                                    <td className="py-3 text-slate-700">{item.po_number}</td>
                                    <td className="py-3 text-slate-700 font-medium">{item.product_name}</td>
                                    <td className="py-3 text-right text-slate-700">{item.quantity}</td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot className="border-t border-slate-300">
                            <tr>
                                <td colSpan={2} className="py-3 text-right font-bold text-slate-800">Total Items</td>
                                <td className="py-3 text-right font-bold text-slate-800">
                                    {items.reduce((sum, item) => sum + item.quantity, 0)}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                {/* Terms / Footer */}
                <div className="mt-auto pt-8 border-t border-slate-200 text-xs text-slate-400 flex flex-col gap-1">
                    <p className="font-semibold text-slate-500">TERMS & INSTRUCTIONS (ข้อกำหนดและคำแนะนำ):</p>
                    <p>1. โปรดแสดงเอกสารนี้ที่ป้อมยามรักษาความปลอดภัยเมื่อมาถึง .</p>
                    <p>2. หากมาถึงก่อนเกิน 30 นาทีหรือหลังเวลานัดหมาย อาจถูกปฏิเสธการเข้าพื้นที่ .</p>
                    <p>3. ต้องสวมใส่อุปกรณ์ป้องกันภัยส่วนบุคคล (PPE) ตลอดเวลาที่อยู่ในพื้นที่ .</p>

                    <div className="mt-6 flex justify-between items-end">
                        <p>Generated: {new Date().toLocaleString('en-GB')}</p>
                        <p className="font-mono">ID: {booking.id}</p>
                    </div>
                </div>

            </div>

            <style jsx global>{`
                @media print {
                    @page { margin: 0; }
                    body { background: white; }
                }
            `}</style>
        </div>
    );
}
