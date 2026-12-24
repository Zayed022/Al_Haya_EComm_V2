import mongoose from 'mongoose';

export async function connectDatabase() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not configured.');
  mongoose.set('strictQuery', true);
  const configuredPoolSize = Number.parseInt(process.env.MONGODB_MAX_POOL_SIZE || '10', 10);
  const maxPoolSize = Math.min(100, Math.max(1, Number.isFinite(configuredPoolSize) ? configuredPoolSize : 10));
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize,
    minPoolSize: 0,
    maxIdleTimeMS: 60000,
    connectTimeoutMS: 10000,
  });
  console.log('MongoDB Atlas connected.');
}
