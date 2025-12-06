-- ======================================================================================
-- PROJECT: SABPS (Updated Schema v2)
-- ======================================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. MASTER DATA
CREATE TABLE suppliers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    current_otif_score NUMERIC(5,2) DEFAULT 100.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('admin', 'supplier', 'purchase', 'warehouse', 'planning', 'security')),
    supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE docks (
    id SERIAL PRIMARY KEY,
    dock_name VARCHAR(50) NOT NULL,
    max_capacity INTEGER NOT NULL DEFAULT 1,
    is_active BOOLEAN DEFAULT TRUE
);

-- 2. TRANSACTION DATA
CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_ref VARCHAR(20) UNIQUE NOT NULL, 
    supplier_id UUID REFERENCES suppliers(id) ON DELETE CASCADE,
    
    scheduled_date DATE NOT NULL,
    expected_arrival_time TIME NOT NULL,
    expected_unload_duration INTERVAL NOT NULL,
    expected_departure_time TIME GENERATED ALWAYS AS (expected_arrival_time + expected_unload_duration) STORED,
    
    truck_license_plate TEXT,
    truck_type VARCHAR(50) CHECK (truck_type IN ('4W', '6W', '8W', '10W', '12W', '18W', '22W')),
    is_urgent BOOLEAN DEFAULT FALSE,
    
    status VARCHAR(20) DEFAULT 'booked' CHECK (status IN ('booked', 'checked_in', 'loading', 'completed', 'cancelled')),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- [UPDATED TABLE]
CREATE TABLE booking_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    supplier_id UUID REFERENCES suppliers(id) ON DELETE CASCADE,
    booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
    
    po_number TEXT NOT NULL,
    
    -- [CHANGE 1] Renamed from sku
    product_name TEXT NOT NULL, 
    
    -- [CHANGE 2] New Columns added
    unit VARCHAR(50),           
    pallet_qty INTEGER,         
    remark TEXT,                
    
    planned_qty INTEGER NOT NULL,
    actual_qty INTEGER,
    rejected_qty INTEGER DEFAULT 0,
    reject_reason TEXT,
    
    status VARCHAR(30) DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'ATTACHED_TO_BOOKING', 'RECEIVED')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. OPERATIONAL & ANALYTIC DATA
CREATE TABLE booking_events (
    booking_id UUID PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE,
    actual_in_time TIMESTAMP WITH TIME ZONE,
    actual_out_time TIMESTAMP WITH TIME ZONE,
    recorded_by UUID REFERENCES users(id)
);

CREATE TABLE exceptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_id UUID REFERENCES bookings(id) ON DELETE CASCADE,
    incident_type VARCHAR(50),
    incident_reason TEXT, 
    status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'WAIVED', 'PENALIZED')),
    admin_comment TEXT,
    reviewed_by UUID REFERENCES users(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);