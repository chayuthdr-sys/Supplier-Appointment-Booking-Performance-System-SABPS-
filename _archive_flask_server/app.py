from flask import Flask, render_template, request, jsonify
import psycopg2
from psycopg2.extras import RealDictCursor
import uuid
from datetime import datetime

app = Flask(__name__)

# ==========================================
# ⚙️ CONFIGURATION
# ==========================================
DB_CONFIG = {
    "dbname": "sabps_test",
    "user": "postgres",
    "password": "p@ssw0rd00",
    "host": "172.26.10.199",
    "port": "5432"
}

# Hardcoded Supplier ID as requested
TEST_SUPPLIER_ID = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11"

# ==========================================
# 🔌 DATABASE HELPER FUNCTIONS
# ==========================================
def get_db_connection():
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        return conn
    except Exception as e:
        print(f"❌ DB Connection Error: {e}")
        return None

def execute_query(query, params=None, fetch=False):
    conn = get_db_connection()
    if not conn: return None
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(query, params)
            if fetch:
                result = cur.fetchall()
                return result
            conn.commit()
            return True
    except Exception as e:
        print(f"❌ Query Error: {e}")
        if conn: conn.rollback()
        return None
    finally:
        if conn: conn.close()

# ==========================================
# 🧠 LOGIC ENGINE
# ==========================================

@app.route('/api/login', methods=['POST'])
def login():
    # Mock login for now, returning the hardcoded supplier
    return jsonify({
        "status": "success", 
        "name": "Thai Pack Co., Ltd.", 
        "supplier_id": TEST_SUPPLIER_ID
    })

@app.route('/api/slots', methods=['GET'])
def get_busy_slots():
    date = request.args.get('date') # YYYY-MM-DD
    if not date:
        return jsonify([])
        
    sql = """
        SELECT to_char(expected_arrival_time, 'HH24:MI') as start_time
        FROM bookings 
        WHERE scheduled_date = %s
    """
    results = execute_query(sql, (date,), fetch=True)
    if results:
        return jsonify(results)
    return jsonify([])

# ==========================================
# 📦 ITEM MANAGEMENT (NEW)
# ==========================================

@app.route('/api/items/create', methods=['POST'])
def create_item():
    data = request.json
    supplier_id = data.get('supplier_id', TEST_SUPPLIER_ID)
    
    sql = """
        INSERT INTO booking_items (supplier_id, po_number, sku, quantity, status)
        VALUES (%s, %s, %s, %s, 'DRAFT')
        RETURNING id;
    """
    params = (
        supplier_id,
        data.get('po_number'),
        data.get('sku'),
        data.get('quantity')
    )
    
    # We need to fetch the ID, so we use a custom execution here or update execute_query to support RETURNING
    # Since execute_query returns boolean for non-fetch, we'll do it manually or assume success
    # Let's just return success for now.
    
    res = execute_query(sql, params)
    if res:
        return jsonify({"status": "success"})
    return jsonify({"status": "fail", "message": "Database Error"}), 500

@app.route('/api/items', methods=['GET'])
def get_items():
    supplier_id = request.args.get('supplier_id', TEST_SUPPLIER_ID)
    
    sql = """
        SELECT id, po_number, sku, quantity, status 
        FROM booking_items 
        WHERE supplier_id = %s AND status = 'DRAFT'
        ORDER BY created_at DESC
    """
    results = execute_query(sql, (supplier_id,), fetch=True)
    return jsonify(results if results else [])

# ==========================================
# 🚚 BOOKING (UPDATED)
# ==========================================

@app.route('/api/book', methods=['POST'])
def book():
    data = request.json
    supplier_id = data.get('supplier_id', TEST_SUPPLIER_ID)
    booking_date = data.get('bookingDate') # YYYY-MM-DD
    time_slot = data.get('time') # HH:MM
    item_ids = data.get('item_ids', []) # List of booking_item IDs
    
    if not item_ids:
        return jsonify({"status": "fail", "message": "No items selected"}), 400

    booking_id = str(uuid.uuid4())
    
    # 1. Create Booking
    # Note: bookings table has 'booking_ref' which we might need to generate.
    # Let's generate a simple ref.
    booking_ref = f"BK-{int(datetime.now().timestamp())}"
    
    sql_booking = """
        INSERT INTO bookings (
            id, supplier_id, scheduled_date, expected_arrival_time, 
            booking_ref, status, created_at, updated_at, expected_unload_duration
        ) VALUES (%s, %s, %s, %s, %s, 'booked', NOW(), NOW(), '30 minutes')
    """
    params_booking = (
        booking_id,
        supplier_id,
        booking_date,
        time_slot,
        booking_ref
    )
    
    conn = get_db_connection()
    if not conn: return jsonify({"status": "fail", "message": "DB Connection Error"}), 500
    
    try:
        cur = conn.cursor()
        cur.execute(sql_booking, params_booking)
        
        # 2. Update Items
        if item_ids:
            # Convert list to tuple for SQL IN clause
            # item_ids is a list of integers
            sql_items = """
                UPDATE booking_items 
                SET booking_id = %s, status = 'ATTACHED'
                WHERE id = ANY(%s) AND supplier_id = %s
            """
            cur.execute(sql_items, (booking_id, item_ids, supplier_id))
            
        conn.commit()
        return jsonify({"status": "success", "booking_ref": booking_ref, "booking_id": booking_id})
        
    except Exception as e:
        conn.rollback()
        print(f"❌ Booking Error: {e}")
        return jsonify({"status": "fail", "message": str(e)}), 500
    finally:
        conn.close()

# ==========================================
# 🖥️ ROUTES (FRONTEND)
# ==========================================
@app.route('/')
def index(): return "SABPS Backend Running"

if __name__ == '__main__':
    print("🚀 SABPS Backend Starting...")
    app.run(host='0.0.0.0', port=8080)