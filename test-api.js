async function testCreateBooking() {
    const url = 'http://localhost:3000/api/bookings/create';

    // สุ่มเลข Booking Ref
    const randomRef = 'BK-' + Math.floor(Math.random() * 10000);

    const data = {
        supplier_id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
        booking_ref: randomRef,

        // ตรงตาม Schema เป๊ะๆ แล้ว
        scheduled_date: "2023-12-01",
        expected_arrival_time: "10:00:00",
        expected_unload_duration: "1 hour",

        truck_license_plate: "10-9999",
        truck_type: "6W",
        is_urgent: false,

        // รายการสินค้า
        item_ids: [
            "c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33",
            "d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44"
        ]
    };

    try {
        console.log("SENDING:", JSON.stringify(data, null, 2));
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json();
        console.log('--- RESULT ---');
        console.log(result);
    } catch (error) {
        console.error('--- ERROR ---', error);
    }
}

testCreateBooking();