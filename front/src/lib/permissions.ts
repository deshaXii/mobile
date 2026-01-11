export type Role = 'super_admin' | 'admin' | 'monitor' | 'data_entry' | 'technician';
export type Permission = string;

export const PERMS = {
  USERS_READ: 'users.read',
  USERS_CREATE: 'users.create',
  USERS_UPDATE: 'users.update',
  USERS_DELETE: 'users.delete',

  DEPTS_READ: 'departments.read',
  DEPTS_MANAGE: 'departments.manage',
  DEPTS_ASSIGN_MONITOR: 'departments.assign_monitor',

  REPAIRS_READ_ALL: 'repairs.read.all',
  REPAIRS_READ_DEPARTMENT: 'repairs.read.department',
  REPAIRS_READ_ASSIGNED: 'repairs.read.assigned',
  REPAIRS_READ_OWN_CREATED: 'repairs.read.own_created',
  REPAIRS_CREATE: 'repairs.create',
  REPAIRS_UPDATE_CORE: 'repairs.update.core',
  REPAIRS_UPDATE_TECH: 'repairs.update.tech',
  REPAIRS_CHANGE_STATUS: 'repairs.change_status',
  REPAIRS_REASSIGN_TECH: 'repairs.reassign_tech',
  REPAIRS_TRANSFER_DEPT: 'repairs.transfer_department',
  REPAIRS_DELETE: 'repairs.delete',

  CHANGE_REQUESTS_READ: 'change_requests.read',
  CHANGE_REQUESTS_REVIEW: 'change_requests.review',

  SUPPLIERS_MANAGE: 'suppliers.manage',
  INVENTORY_MANAGE: 'inventory.manage',
  INVOICES_READ: 'invoices.read',
  INVOICES_MANAGE: 'invoices.manage',
  ACCOUNTS_READ: 'accounts.read',
  ACCOUNTS_MANAGE: 'accounts.manage',
  SETTINGS_MANAGE: 'settings.manage',
  DASHBOARD_READ: 'dashboard.read',
  TRACKING_MESSAGE: 'tracking.message',
} as const;

export const ROLE_BASE_PERMISSIONS: Record<Role, Permission[] | ['*']> = {
  super_admin: ['*'],
  admin: [
    PERMS.USERS_READ, PERMS.USERS_CREATE, PERMS.USERS_UPDATE, PERMS.USERS_DELETE,
    PERMS.DEPTS_READ, PERMS.DEPTS_MANAGE, PERMS.DEPTS_ASSIGN_MONITOR,
    PERMS.REPAIRS_READ_ALL, PERMS.REPAIRS_CREATE, PERMS.REPAIRS_UPDATE_CORE, PERMS.REPAIRS_UPDATE_TECH,
    PERMS.REPAIRS_CHANGE_STATUS, PERMS.REPAIRS_REASSIGN_TECH, PERMS.REPAIRS_TRANSFER_DEPT, PERMS.REPAIRS_DELETE,
    PERMS.CHANGE_REQUESTS_READ, PERMS.CHANGE_REQUESTS_REVIEW,
    PERMS.SUPPLIERS_MANAGE, PERMS.INVENTORY_MANAGE,
    PERMS.INVOICES_READ, PERMS.INVOICES_MANAGE,
    PERMS.ACCOUNTS_READ, PERMS.ACCOUNTS_MANAGE,
    PERMS.SETTINGS_MANAGE, PERMS.DASHBOARD_READ, PERMS.TRACKING_MESSAGE
  ],
  monitor: [
    PERMS.DEPTS_READ,
    PERMS.REPAIRS_READ_DEPARTMENT,
    PERMS.REPAIRS_CHANGE_STATUS,
    PERMS.REPAIRS_REASSIGN_TECH,
    PERMS.REPAIRS_TRANSFER_DEPT,
    PERMS.CHANGE_REQUESTS_READ,
    PERMS.TRACKING_MESSAGE,
    PERMS.DASHBOARD_READ
  ],
  data_entry: [
    PERMS.REPAIRS_CREATE,
    PERMS.REPAIRS_READ_OWN_CREATED,
    PERMS.CHANGE_REQUESTS_READ
  ],
  technician: [
    PERMS.REPAIRS_READ_ASSIGNED,
    PERMS.REPAIRS_UPDATE_TECH,
    PERMS.CHANGE_REQUESTS_READ
  ]
};

export function computeEffectivePermissions(
  role: Role,
  extra: Permission[] = [],
  revoked: Permission[] = []
): Permission[] | ['*'] {
  const base = ROLE_BASE_PERMISSIONS[role];
  if (base[0] === '*') return ['*'];
  const set = new Set(base);
  for (const p of extra) set.add(p);
  for (const p of revoked) set.delete(p);
  return Array.from(set);
}

export function hasPerm(perms: Permission[] | ['*'] | undefined, perm: Permission) {
  if (!perms) return false;
  if ((perms as any)[0] === '*') return true;
  return (perms as Permission[]).includes(perm);
}
