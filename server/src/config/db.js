import mongoose from "mongoose";

async function connectDB() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error(
      "MONGODB_URI is missing. Add it to the server/.env file."
    );
  }

  const connection = await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log("MongoDB connected successfully");
  console.log(`Database host: ${connection.connection.host}`);
  console.log(`Database name: ${connection.connection.name}`);

  return connection;
}

export default connectDB;