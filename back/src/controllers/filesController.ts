import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { GridFSBucket, ObjectId } from 'mongodb';
import { env } from '../config/env';
import { writeAudit } from '../services/audit';

function bucket() {
  const db = mongoose.connection.db;
  if (!db) throw new Error('DB not ready');
  return new GridFSBucket(db, { bucketName: 'uploads' });
}

export async function uploadFile(req: Request, res: Response) {
  const u = req.user!;
  const file = (req as any).file as Express.Multer.File | undefined;
  if (!file) return res.status(400).json({ message: 'No file' });
  if (file.size > env.MAX_FILE_BYTES) return res.status(400).json({ message: 'File too large' });

  const b = bucket();
  const upload = b.openUploadStream(file.originalname, { contentType: file.mimetype, metadata: { uploadedBy: u._id, uploadedAt: new Date() } });
  upload.end(file.buffer);

  upload.on('error', () => res.status(500).json({ message: 'Upload failed' }));
  upload.on('finish', async () => {
    await writeAudit({ user: u, action: 'files.upload', entityType: 'file', entityId: String(upload.id), meta: { name: file.originalname, mime: file.mimetype, size: file.size }, ip: req.ip, userAgent: req.get('user-agent') || '' });
    res.status(201).json({ fileId: String(upload.id), filename: file.originalname, mime: file.mimetype, size: file.size });
  });
}

export async function downloadFile(req: Request, res: Response) {
  const fileId = req.params.id;
  const b = bucket();
  const _id = new ObjectId(fileId);

  const files = await mongoose.connection.db!.collection('uploads.files').find({ _id }).toArray();
  if (!files.length) return res.status(404).json({ message: 'Not found' });
  const meta = files[0];
  res.setHeader('Content-Type', meta.contentType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `inline; filename="${meta.filename || 'file'}"`);

  const stream = b.openDownloadStream(_id);
  stream.on('error', () => res.status(404).end());
  stream.pipe(res);
}

export async function deleteFile(req: Request, res: Response) {
  const u = req.user!;
  const fileId = req.params.id;
  const b = bucket();
  const _id = new ObjectId(fileId);
  await b.delete(_id);
  await writeAudit({ user: u, action: 'files.delete', entityType: 'file', entityId: fileId, ip: req.ip, userAgent: req.get('user-agent') || '' });
  res.json({ message: 'ok' });
}
