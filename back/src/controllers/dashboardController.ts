import { Request, Response } from 'express';
import { Repair } from '../models/Repair';

export async function dashboard(req: Request, res: Response) {
  const delivered = await Repair.find({ status: 'تم التسليم', deletedAt: null })
    .select('receivedAt deliveredAt assignedTechnicianId currentDepartmentId finalPrice parts')
    .lean();

  let count = 0;
  let totalMs = 0;

  const byTechnician: Record<string, { count: number; avgDays: number; revenue: number; partsCost: number }> = {};
  const byDepartment: Record<string, { count: number; revenue: number; partsCost: number }> = {};

  for (const r of delivered) {
    const start = r.receivedAt ? new Date(r.receivedAt).getTime() : 0;
    const end = r.deliveredAt ? new Date(r.deliveredAt).getTime() : 0;
    if (start && end && end >= start) {
      count += 1;
      totalMs += (end - start);
      const techId = r.assignedTechnicianId ? String(r.assignedTechnicianId) : 'unassigned';
      const deptId = r.currentDepartmentId ? String(r.currentDepartmentId) : 'unknown';
      const rev = r.finalPrice || 0;
      let pc = 0;
      if (Array.isArray(r.parts)) for (const p of r.parts) pc += (p.unitCost || 0) * (p.qty || 0);

      if (!byTechnician[techId]) byTechnician[techId] = { count: 0, avgDays: 0, revenue: 0, partsCost: 0 };
      byTechnician[techId].count += 1;
      byTechnician[techId].revenue += rev;
      byTechnician[techId].partsCost += pc;
      // avgDays computed later

      if (!byDepartment[deptId]) byDepartment[deptId] = { count: 0, revenue: 0, partsCost: 0 };
      byDepartment[deptId].count += 1;
      byDepartment[deptId].revenue += rev;
      byDepartment[deptId].partsCost += pc;
    }
  }

  const avgMs = count ? totalMs / count : 0;
  const avgDays = avgMs / (1000 * 60 * 60 * 24);

  res.json({
    deliveredCount: delivered.length,
    avgRepairDays: avgDays,
    productivityByTechnician: byTechnician,
    profitByDepartment: Object.fromEntries(Object.entries(byDepartment).map(([k, v]) => [k, { ...v, grossProfit: v.revenue - v.partsCost }]))
  });
}
