# Repair Shop Backend (Vercel-friendly)

## What this backend includes (matches your old system minus Backup/Notifications)
- Repairs workflow + departments + technicians assignment
- Inventory + suppliers + auto stock deduction on parts usage
- Parts invoices report (paid/unpaid + date filter)
- Accounts summary + extra transactions
- Public tracking page API + feedback
- Internal chat (REST polling, no sockets) + repair chat
- Strict RBAC/ABAC: super_admin / admin / monitor / data_entry / technician
- Change Requests: any non-admin edit/delete/transfer/reassign can be requested and must be approved by admin
- Single Audit Log: every create/update/delete/review action is written with actor + time + before/after
- Optional file uploads stored in Mongo GridFS (no paid S3)

## Deploy to Vercel
1. Set environment variables:
   - MONGODB_URI
   - JWT_SECRET (>= 16 chars)
   - INIT_SUPER_ADMIN_SECRET
   - CORS_ORIGINS (comma-separated)
2. Deploy.
3. Initialize the owner:
   `POST /api/auth/init-super-admin` with JSON:
   `{ "secret":"...", "name":"Owner", "username":"owner", "password":"..." }`
4. Login: `POST /api/auth/login`

## Core approval rule
- `super_admin` and `admin` can change repairs directly.
- `monitor` can:
  - See all repairs in his department
  - Change repair status directly for repairs currently in his department
  - Reassign/transfer can be done via **Change Request** if you want admin approval (use /repairs/:id/change-requests)
  - Send customer updates on tracking page for dept repairs
- `data_entry` can:
  - Create repairs directly (no approval)
  - Request edit/delete for repairs he created (admin approval)
- `technician` can:
  - See assigned repairs
  - Edit technical fields (notes, status)
  - Request transfer/reassign/delete/edit via Change Requests

## Endpoints (high level)
- Auth: /api/auth/init-super-admin , /api/auth/login
- Repairs: /api/repairs
- Change requests: /api/change-requests
- Inventory: /api/inventory
- Suppliers: /api/suppliers
- Invoices: /api/invoices/parts
- Accounts: /api/accounts/summary , /api/accounts/transactions
- Settings: /api/settings
- Dashboard: /api/dashboard
- Audit: /api/audit
- Public tracking: /api/public/repairs/:token (+ feedback)
- Files (GridFS): /api/files/upload , /api/files/:id
- Attachments: /api/repairs/:id/attachments/(link|file)
- Chat: /api/chat/dm/:userId , /api/chat/repair/:repairId
