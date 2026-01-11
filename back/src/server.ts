import { createApp } from './app';
import { connectDb } from './db/connect';
import { env } from './config/env';
import { Supplier } from './models/Supplier';

async function main() {
  await connectDb();
  // Ensure default shop supplier exists
  const exists = await Supplier.findOne({ normalizedName: 'المحل' }).lean();
  if (!exists) await Supplier.create({ name: 'المحل', phone: '', notes: '' } as any);
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`API listening on :${env.PORT}`);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
