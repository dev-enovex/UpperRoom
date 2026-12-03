
import mongoose from 'mongoose';

let cachedConnection = null;
let connectionPromise = null;

export default async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is missing.');
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(process.env.MONGODB_URI)
      .then((connection) => {
        cachedConnection = connection.connection;
        console.log('MongoDB connected to database:', connection.connection.name);
        return cachedConnection;
      })
      .catch((error) => {
        connectionPromise = null;
        throw error;
      });
  }

  if (cachedConnection && mongoose.connection.readyState === 1) {
    return cachedConnection;
  }

  return connectionPromise;
}
