import { Request, Response } from 'express';
import { z } from 'zod';
import { Repair } from '../models/Repair';

const QuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  paid: z.enum(['true','false']).optional()
});

export async function partsInvoices(req: Request, res: Response) {
  const q = QuerySchema.parse(req.query);
  const from = q.from ? new Date(q.from) : null;
  const to = q.to ? new Date(q.to) : null;
  const paid = q.paid ? q.paid === 'true' : null;
  const match: any = { deletedAt: null };

  // Aggregation: unwind parts
  const pipeline: any[] = [
    { $match: match },
    { $unwind: '$parts' }
  ];

  const partMatch: any = {};
  if (from || to) {
    partMatch['parts.purchaseDate'] = {};
    if (from) partMatch['parts.purchaseDate'].$gte = from;
    if (to) partMatch['parts.purchaseDate'].$lte = to;
  }
  if (paid !== null) partMatch['parts.paid'] = paid;
  if (Object.keys(partMatch).length) pipeline.push({ $match: partMatch });

  pipeline.push(
    {
      $group: {
        _id: { supplierId: '$parts.supplierId', supplierName: '$parts.supplierId' },
        totalCost: { $sum: { $multiply: ['$parts.unitCost', '$parts.qty'] } },
        count: { $sum: 1 },
        paidCount: { $sum: { $cond: ['$parts.paid', 1, 0] } },
        items: {
          $push: {
            repairNo: '$repairNo',
            repairId: '$_id',
            partId: '$parts._id',
            name: '$parts.name',
            qty: '$parts.qty',
            unitCost: '$parts.unitCost',
            purchaseDate: '$parts.purchaseDate',
            paid: '$parts.paid'
          }
        }
      }
    },
    { $sort: { totalCost: -1 } }
  );

  const result = await Repair.aggregate(pipeline);
  res.json(result);
}
