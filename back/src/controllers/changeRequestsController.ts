import { Request, Response } from 'express';
import { z } from 'zod';
import { ChangeRequest } from '../models/ChangeRequest';
import { Repair } from '../models/Repair';
import { writeAudit } from '../services/audit';

export async function listChangeRequests(req: Request, res: Response) {
  const { status, type, entityId } = req.query as any;
  const filter: any = {};
  if (status) filter.status = status;
  if (type) filter.type = type;
  if (entityId) filter.entityId = entityId;
  const items = await ChangeRequest.find(filter).sort({ createdAt: -1 }).limit(500).lean();
  res.json(items);
}

const ReviewSchema = z
  .object({
    decision: z.enum(['approved', 'rejected', 'approve', 'reject']),
    note: z.string().optional(),
    reviewNote: z.string().optional()
  })
  .transform((v) => ({
    decision: (v.decision === 'approve' ? 'approved' : v.decision === 'reject' ? 'rejected' : v.decision) as
      | 'approved'
      | 'rejected',
    reviewNote: (v.note ?? v.reviewNote ?? '') as string
  }));

export async function reviewChangeRequest(req: Request, res: Response) {
  const u = req.user!;
  const body = ReviewSchema.parse(req.body);
  const cr = await ChangeRequest.findById(req.params.id);
  if (!cr) return res.status(404).json({ message: 'Not found' });
  if (cr.status !== 'pending') return res.status(400).json({ message: 'Already reviewed' });

  const beforeCR = cr.toObject();

  // Apply when approved
  if (body.decision === 'approved') {
    if (cr.entityType === 'repair') {
      const repair = await Repair.findById(cr.entityId);
      if (!repair) return res.status(404).json({ message: 'Repair not found' });
      const beforeRepair = repair.toObject();

      if (cr.type === 'repair.delete') {
        repair.deletedAt = new Date();
      } else if (cr.type === 'repair.edit') {
        // payload should contain only safe fields; validated by frontend/backend later.
        Object.assign(repair, cr.payload);
      } else if (cr.type === 'repair.transfer_department') {
        repair.currentDepartmentId = cr.payload?.toDepartmentId ?? repair.currentDepartmentId;
      } else if (cr.type === 'repair.reassign_technician') {
        repair.assignedTechnicianId = cr.payload?.toTechnicianId ?? repair.assignedTechnicianId;
      } else if (cr.type === 'repair.change_status') {
        repair.status = cr.payload?.status ?? repair.status;
      }

      await repair.save();

      await writeAudit({ user: u, action: 'change_requests.apply', entityType: 'repair', entityId: String(repair._id), before: beforeRepair, after: repair.toObject(), meta: { changeRequestId: String(cr._id), type: cr.type }, ip: req.ip, userAgent: req.get('user-agent') || '' });
    }
  }

  cr.status = body.decision;
  cr.reviewedBy = u._id as any;
  cr.reviewedAt = new Date();
  cr.reviewNote = body.reviewNote || '';
  await cr.save();

  await writeAudit({ user: u, action: 'change_requests.review', entityType: 'change_request', entityId: String(cr._id), before: beforeCR, after: cr.toObject(), ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}
