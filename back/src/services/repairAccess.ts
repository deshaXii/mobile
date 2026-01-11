import { AuthUser } from '../middleware/auth';
import { Repair } from '../models/Repair';

export function isSuperOrAdmin(user: AuthUser) {
  return user.role === 'super_admin' || user.role === 'admin';
}

export function canViewRepair(user: AuthUser, repair: any): boolean {
  if (isSuperOrAdmin(user)) return true;
  if (user.role === 'monitor') {
    const deptId = user.departmentId;
    if (!deptId) return false;
    // Visible if current dept or any flow step in dept
    if (repair.currentDepartmentId && String(repair.currentDepartmentId) === deptId) return true;
    if (Array.isArray(repair.flows) && repair.flows.some((s: any) => String(s.departmentId) === deptId)) return true;
    return false;
  }
  if (user.role === 'data_entry') {
    return String(repair.createdBy) === user._id;
  }
  if (user.role === 'technician') {
    return String(repair.assignedTechnicianId) === user._id || (Array.isArray(repair.flows) && repair.flows.some((s: any) => String(s.technicianId) === user._id));
  }
  return false;
}

export function canSendCustomerUpdate(user: AuthUser, repair: any): boolean {
  if (isSuperOrAdmin(user)) return true;
  if (user.role === 'monitor') {
    const deptId = user.departmentId;
    if (!deptId) return false;
    return repair.currentDepartmentId && String(repair.currentDepartmentId) === deptId;
  }
  return false;
}

export function canModifyTechFields(user: AuthUser, repair: any): boolean {
  if (isSuperOrAdmin(user)) return true;
  if (user.role === 'monitor') {
    const deptId = user.departmentId;
    if (!deptId) return false;
    return repair.currentDepartmentId && String(repair.currentDepartmentId) === deptId;
  }
  if (user.role === 'technician') {
    return String(repair.assignedTechnicianId) === user._id;
  }
  return false;
}
