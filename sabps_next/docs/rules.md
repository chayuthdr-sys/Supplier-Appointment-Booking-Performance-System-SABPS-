# Project Development Rules & Safeguards

This document outlines critical development rules to prevent recurring issues, specifically derived from past bugs and UX failures.

## 1. UX & Interaction Rules
### ⛔ No Blocking Native Dialogs for Critical Flows
**Rule:** Do not use `window.confirm()` or `alert()` for critical administrative actions (e.g., Edit, Delete, Save).
**Reason:**
- Native dialogs block the main thread and can fail silently in automated testing environments or specific browser contexts.
- They provide poor UX compared to custom modals.
- "No response" issues are often caused by these dialogs being blocked or hidden.

**✅ Best Practice:**
- Use **Custom Modals** for confirmations.
- Use **In-Context Warnings** (banners/alerts) inside the UI for non-blocking notifications.
- Example: If a record is locked, open the edit modal immediately but display a yellow warning banner inside it.

## 2. Backend Security & Permissions
### 🛡️ Robust Role Checks
**Rule:** Always normalize user roles before permission checks.
**Reason:**
- String comparisons are case-sensitive by default. A user with role "Admin" should not fail a check for "admin".
- Header vs. Body payload discrepancies can cause permission bypass or denial.

**✅ Best Practice:**
```javascript
// correct
const normalizedRole = String(role).toLowerCase();
const isAdmin = normalizedRole === 'admin';
```
- **Logging:** Always log the *normalized* role when a permission check fails to aid debugging.

## 3. "Locked" State Handling
### 🔓 Admin Override Principle
**Rule:** The "Locked" state (e.g., printed documents) serves as a warning, NOT a hard block for Admins.
**Reason:**
- Admins typically need to fix mistakes even after a document is printed.
- Hard blocks causing dead ends frustration.

**✅ Best Practice:**
- **Frontend:** Show warning, allow proceeding.
- **Backend:** `if (locked && !isAdmin) return 403;` (Admins bypass).
- **Testing:** Every feature with a "Lock" must have a documented test case for "Admin Bypass".
