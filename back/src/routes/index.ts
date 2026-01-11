import { Router } from 'express';
import multer from 'multer';
import { login, initSuperAdmin } from '../controllers/authController';
import { requireAuth, requireAdmin, requirePermission } from '../middleware/auth';
import { PERMS } from '../utils/permissions';
import * as users from '../controllers/usersController';
import * as depts from '../controllers/departmentsController';
import * as repairs from '../controllers/repairsController';
import * as changeRequests from '../controllers/changeRequestsController';
import * as suppliers from '../controllers/suppliersController';
import * as inventory from '../controllers/inventoryController';
import * as invoices from '../controllers/invoicesController';
import * as accounts from '../controllers/accountsController';
import * as settings from '../controllers/settingsController';
import * as dashboard from '../controllers/dashboardController';
import * as audit from '../controllers/auditController';
import * as publicCtrl from '../controllers/publicController';
import * as files from '../controllers/filesController';
import * as chat from '../controllers/chatController';

const upload = multer({ storage: multer.memoryStorage() });

export const router = Router();

// Public
router.post('/auth/init-super-admin', initSuperAdmin);
router.post('/auth/login', login);
router.get('/public/repairs/:token', publicCtrl.getPublicRepair);
router.post('/public/repairs/:token/feedback', publicCtrl.submitFeedback);

// Authenticated
router.use(requireAuth);

// Users (admin only)
router.get('/users', requirePermission(PERMS.USERS_READ), users.listUsers);
router.post('/users', requirePermission(PERMS.USERS_CREATE), users.createUser);
router.put('/users/:id', requirePermission(PERMS.USERS_UPDATE), users.updateUser);
router.delete('/users/:id', requirePermission(PERMS.USERS_DELETE), users.deleteUser);

// Departments
router.get('/departments', requirePermission(PERMS.DEPTS_READ), depts.listDepartments);
router.get('/departments/:id/details', requirePermission(PERMS.DEPTS_READ), depts.getDepartmentDetails);
router.post('/departments', requirePermission(PERMS.DEPTS_MANAGE), depts.createDepartment);
router.put('/departments/:id', requirePermission(PERMS.DEPTS_MANAGE), depts.updateDepartment);
router.delete('/departments/:id', requirePermission(PERMS.DEPTS_MANAGE), depts.deleteDepartment);
router.post('/departments/:id/assign-monitor', requirePermission(PERMS.DEPTS_ASSIGN_MONITOR), depts.assignMonitor);
router.post('/departments/:id/technicians', requirePermission(PERMS.DEPTS_MANAGE), depts.addTechnicianToDepartment);
router.delete('/departments/:id/technicians/:userId', requirePermission(PERMS.DEPTS_MANAGE), depts.removeTechnicianFromDepartment);

// Repairs
router.get('/repairs', repairs.listRepairs);
router.get('/repairs/:id', repairs.getRepair);
router.post('/repairs', requirePermission(PERMS.REPAIRS_CREATE), repairs.createRepair);
router.put('/repairs/:id', requirePermission(PERMS.REPAIRS_UPDATE_CORE), repairs.adminUpdateRepairCore);
router.patch('/repairs/:id/tech', repairs.updateRepairTech);
router.patch('/repairs/:id/status', repairs.changeStatus);
router.patch('/repairs/:id/assignment', requireAdmin, repairs.adminUpdateAssignment);
router.post('/repairs/:id/change-requests', repairs.createChangeRequestForRepair);
router.post('/repairs/:id/parts', repairs.addPart);
router.post('/repairs/:id/attachments/link', repairs.addAttachmentLink);
router.post('/repairs/:id/attachments/file', upload.single('file'), repairs.addAttachmentFile);
router.patch('/repairs/:id/parts/:partId/mark-paid', requirePermission(PERMS.INVOICES_MANAGE), repairs.markPartPaid);
router.post('/repairs/:id/customer-updates', requirePermission(PERMS.TRACKING_MESSAGE), repairs.addCustomerUpdate);
router.post('/repairs/:id/ratings', repairs.addTechnicianRating);

// Change Requests (admin review)
router.get('/change-requests', requirePermission(PERMS.CHANGE_REQUESTS_READ), changeRequests.listChangeRequests);
router.post('/change-requests/:id/review', requirePermission(PERMS.CHANGE_REQUESTS_REVIEW), changeRequests.reviewChangeRequest);

// Suppliers & Inventory (admin only)
router.get('/suppliers', requirePermission(PERMS.SUPPLIERS_MANAGE), suppliers.listSuppliers);
router.get('/suppliers/summary', requirePermission(PERMS.SUPPLIERS_MANAGE), suppliers.summary);
router.post('/suppliers', requirePermission(PERMS.SUPPLIERS_MANAGE), suppliers.createSupplier);
router.put('/suppliers/:id', requirePermission(PERMS.SUPPLIERS_MANAGE), suppliers.updateSupplier);
router.delete('/suppliers/:id', requirePermission(PERMS.SUPPLIERS_MANAGE), suppliers.deleteSupplier);

router.get('/inventory', requirePermission(PERMS.INVENTORY_MANAGE), inventory.listInventory);
router.get('/inventory/summary', requirePermission(PERMS.INVENTORY_MANAGE), inventory.summary);
router.get('/inventory/low-stock', requirePermission(PERMS.INVENTORY_MANAGE), inventory.lowStock);
router.post('/inventory', requirePermission(PERMS.INVENTORY_MANAGE), inventory.createInventoryItem);
router.put('/inventory/:id', requirePermission(PERMS.INVENTORY_MANAGE), inventory.updateInventoryItem);
router.delete('/inventory/:id', requirePermission(PERMS.INVENTORY_MANAGE), inventory.deleteInventoryItem);

// Invoices (admin only)
router.get('/invoices/parts', requirePermission(PERMS.INVOICES_READ), invoices.partsInvoices);

// Accounts (admin only)
router.get('/accounts/summary', requirePermission(PERMS.ACCOUNTS_READ), accounts.summary);
router.get('/accounts/transactions', requirePermission(PERMS.ACCOUNTS_READ), accounts.listTransactions);
router.post('/accounts/transactions', requirePermission(PERMS.ACCOUNTS_MANAGE), accounts.createTransaction);
router.delete('/accounts/transactions/:id', requirePermission(PERMS.ACCOUNTS_MANAGE), accounts.deleteTransaction);

// Settings (admin only)
router.get('/settings', requirePermission(PERMS.SETTINGS_MANAGE), settings.getSettings);
router.put('/settings', requirePermission(PERMS.SETTINGS_MANAGE), settings.upsertSettings);

// Dashboard (admin + monitor + super)
router.get('/dashboard', requirePermission(PERMS.DASHBOARD_READ), dashboard.dashboard);

// Audit log (admin only)
router.get('/audit', requireAdmin, audit.listAudit);
router.post('/audit/resolve', requireAdmin, audit.resolveAuditRefs);

// Files (GridFS)
router.post('/files/upload', upload.single('file'), files.uploadFile);
router.get('/files/:id', files.downloadFile);
router.delete('/files/:id', requireAdmin, files.deleteFile);

// Chat (no sockets; REST only)
router.get('/chat/dm/:userId', chat.listDm);
router.post('/chat/dm/:userId', chat.sendDm);
router.get('/chat/repair/:repairId', chat.listRepairChat);
router.post('/chat/repair/:repairId', chat.sendRepairChat);
