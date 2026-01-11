import serverless from 'serverless-http';
import { createApp } from '../src/app';
import { connectDb } from '../src/db/connect';

let handler: any;

export default async function (req: any, res: any) {
  if (!handler) {
    await connectDb();
    handler = serverless(createApp());
  }
  return handler(req, res);
}
