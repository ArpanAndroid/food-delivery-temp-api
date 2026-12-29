import mongoose from 'mongoose';

export async function connectDB(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/food_delivery_db';

  try {
    const conn = await mongoose.connect(uri);
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown MongoDB error';
    console.error('MongoDB connection error:', message);
    process.exit(1);
  }
}
