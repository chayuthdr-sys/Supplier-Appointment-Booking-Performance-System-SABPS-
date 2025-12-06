# SYSTEM SPECIFICATION: SABPS (Supplier Appointment Booking & Performance System)

## 1. Project Context & Philosophy
* **Goal:** Build a logistics web application for managing supplier appointments and calculating OTIF (On-Time, In-Full) scores.
* **Core Logic:** "ASN-First" (Advance Shipping Notice). Suppliers create *Items* first (Draft pool), then *Book* a time slot and attach those items.
* **Critical Feature:** Fairness in scoring via an "Exception Handling" mechanism.

---

## 2. User Roles & Permissions (Based on `users` table)
1.  **Supplier:** Create items, book slots, view own performance.
2.  **Security (Gate):** Scan QR In/Out, handle "Force Check-in" (Unplanned).
3.  **Warehouse:** Record actual quantities, reject goods, log timestamps (Start/Finish).
4.  **Admin/Purchase:** Manage master data, approve/reject exceptions (Waive/Penalty), view dashboards.

---

## 3. Database Schema Reference
* **Strictly adhere to the provided PostgreSQL `schema.sql`.**
* **Key Tables:** `bookings` (The Promise), `booking_items` (The Content), `booking_events` (The Reality), `exceptions` (The Context).

---

## 4. Detailed Workflows & State Transitions

### WORKFLOW 1: The "ASN" Creation (Pre-Booking)
**Actor:** Supplier
**Goal:** Prepare a list of goods to be shipped (Virtual Shopping Cart).

1.  **Action:** Supplier inputs PO Number, SKU, and Planned Qty.
2.  **System Logic:**
    * INSERT into `booking_items`.
    * **CRITICAL:** Set `booking_id` = `NULL`.
    * Set `status` = `'DRAFT'`.
    * Set `supplier_id` = Current User's Supplier ID.
3.  **UI Output:** Item appears in the "Ready to Ship" pool.

### WORKFLOW 2: The Booking Process
**Actor:** Supplier
**Goal:** Schedule a delivery time and attach items.

1.  **Action:** Supplier selects a Date and Time Slot.
    * *Validation:* Check `docks.max_capacity`. Count existing `bookings` for that slot. If count >= capacity, block (unless `is_urgent` override is active).
2.  **Action:** Supplier selects items from the "Ready to Ship" pool.
    * *Logic:* User checks boxes for multiple `booking_items` (possibly from different POs).
3.  **Action:** Supplier inputs Truck License Plate & Type.
4.  **System Commit:**
    * INSERT into `bookings` (Status: `'booked'`, Generate `booking_ref`).
    * UPDATE selected `booking_items`:
        * Set `booking_id` = New Booking UUID.
        * Set `status` = `'ATTACHED_TO_BOOKING'`.
5.  **Output:** Generate QR Code containing `booking_id`.

### WORKFLOW 3: The Gate Operation (Arrival)
**Actor:** Security Guard (Mobile View)
**Goal:** Verify truck and log arrival time.

1.  **Action:** Scan QR Code.
2.  **System Logic:**
    * Fetch `bookings` details.
    * INSERT into `booking_events`: `booking_id`, `actual_in_time` = NOW(), `recorded_by` = UserID.
    * UPDATE `bookings`: Set `status` = `'checked_in'`.
3.  **Automated Trigger (Lateness Check):**
    * *Condition:* IF `actual_in_time` > `expected_arrival_time` + 30 minutes.
    * *Result:* INSERT into `exceptions`:
        * `incident_type` = `'LATE_ARRIVAL'`
        * `status` = `'PENDING'`

### WORKFLOW 4: The Warehouse Operation (Receiving)
**Actor:** Warehouse Staff (Tablet View)
**Goal:** Unload goods and verify quantity/quality.

1.  **Action:** Click "Start Unloading".
    * UPDATE `booking_events`: Set `actual_dock_start` = NOW().
    * UPDATE `bookings`: Set `status` = `'loading'`.
2.  **Action:** Finish Unloading & Input Data.
    * User enters `actual_qty` and `rejected_qty` for each `booking_item`.
    * User selects `reject_reason` (if applicable).
    * Click "Finish".
3.  **System Commit:**
    * UPDATE `booking_events`: Set `actual_dock_finish` = NOW().
    * UPDATE `booking_items`: Set `status` = `'RECEIVED'`.
    * UPDATE `bookings`: Set `status` = `'completed'`.
4.  **Automated Triggers (Quality & Efficiency):**
    * *Check 1:* IF `actual_qty` < `planned_qty` -> Create Exception (`SHORTAGE`).
    * *Check 2:* IF (`dock_finish` - `dock_start`) > `expected_unload_duration` -> Create Exception (`LONG_UNLOADING`).

### WORKFLOW 5: The Gate Operation (Departure)
**Actor:** Security Guard
**Goal:** Log departure.

1.  **Action:** Scan QR Code (Outbound).
2.  **System Logic:**
    * UPDATE `booking_events`: Set `actual_out_time` = NOW().

### WORKFLOW 6: The Admin Review (Exception Handling)
**Actor:** Admin / Purchase
**Goal:** Ensure fairness before scoring.

1.  **UI:** "Exception Manager" dashboard shows rows with status `'PENDING'`.
2.  **Action:** Admin reviews the reason (e.g., "Flat tire" vs "Warehouse Full").
3.  **Decision:**
    * **Option A (Waive):** Click "Waive". UPDATE `exceptions` status = `'WAIVED'`. (Means: Not Supplier's fault).
    * **Option B (Penalize):** Click "Confirm". UPDATE `exceptions` status = `'PENALIZED'`. (Means: Supplier's fault).

---

## 5. OTIF Calculation Logic (The Algorithm)

**Formula:**
`Score = (OnTime_InFull_Count / (Total_Bookings - Waived_Exceptions)) * 100`

**Definition of "Failure" (Count as 0):**
A booking is FAILED if ANY of the following are true (AND no 'WAIVED' exception exists for that specific issue):
1.  **Late:** Arrival > Scheduled + 30 mins.
2.  **Short:** Actual Qty < Planned Qty.
3.  **Bad Quality:** Rejected Qty > 0.

**Pseudocode for backend function `calculateSupplierScore(supplierId)`:**

```typescript
function calculateScore(supplierId) {
  // 1. Get all COMPLETED bookings for this supplier
  const bookings = db.query("SELECT * FROM bookings WHERE supplier_id = ? AND status = 'completed'");

  let numerator = 0;   // Good deliveries
  let denominator = 0; // Valid deliveries (Total - Waived)

  for (const booking of bookings) {
    // Check for Exceptions linked to this booking
    const exceptions = db.query("SELECT * FROM exceptions WHERE booking_id = ?", booking.id);
    
    // Check if there is a WAIVED exception that "excuses" the whole trip (e.g., Force Majeure)
    const isTotallyWaived = exceptions.some(e => e.status === 'WAIVED' && e.incident_type === 'FORCE_MAJEURE'); 
    
    if (isTotallyWaived) {
       continue; // Skip this booking entirely, don't add to denominator
    }

    denominator++; // This booking counts towards the score

    // Check if Failed
    let isFail = false;
    
    // Logic: If there is a PENALIZED exception, it is a fail.
    // If there is a PENDING exception, treat as fail (conservative).
    const hasPenalty = exceptions.some(e => e.status === 'PENALIZED' || e.status === 'PENDING');
    
    if (hasPenalty) {
        isFail = true;
    } else {
        // Double check raw data if no exception record exists yet (Safety net)
        // ... (Perform raw check logic: Arrival vs Plan, Qty vs Plan)
    }

    if (!isFail) {
        numerator++;
    }
  }

  return (numerator / denominator) * 100;
}