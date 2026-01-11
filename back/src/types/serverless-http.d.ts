declare module 'serverless-http' {
  import type { Handler } from 'aws-lambda';
  import type { RequestHandler } from 'express';

  // Minimal typings sufficient for Vercel/AWS Lambda wrapping
  function serverless(app: any, opts?: any): Handler;
  export default serverless;
}
