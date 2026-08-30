import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";
import connectDB from "./config/db.js";
import {
  startPendingPaymentCleanupScheduler,
} from "./services/pendingPaymentCleanupService.js";

const PORT = Number(process.env.PORT) || 5000;

let server;

async function startServer() {
  await connectDB();

  server = app.listen(PORT, () => {
    console.log("========================================");
    console.log("ÉLÉGANCE API SERVER");
    console.log(`Environment: ${process.env.NODE_ENV}`);
    console.log(`Server: http://localhost:${PORT}`);
    console.log(`Health: http://localhost:${PORT}/api/health`);
    console.log(
      `Categories: http://localhost:${PORT}/api/categories/tree`
    );
    console.log("========================================");
    startPendingPaymentCleanupScheduler();
  });
}

async function shutdown(signal) {
  console.log(`\n${signal} received. Closing server...`);

  if (server) {
    await new Promise((resolve) => {
      server.close(resolve);
    });
  }

  await mongoose.connection.close();

  console.log("HTTP server and MongoDB connection closed");
  process.exit(0);
}

process.on("SIGINT", () => {
  shutdown("SIGINT").catch((error) => {
    console.error("Shutdown error:", error);
    process.exit(1);
  });
});

process.on("SIGTERM", () => {
  shutdown("SIGTERM").catch((error) => {
    console.error("Shutdown error:", error);
    process.exit(1);
  });
});

process.on("unhandledRejection", (error) => {
  console.error("Unhandled promise rejection:", error);

  shutdown("Unhandled rejection").catch(() => {
    process.exit(1);
  });
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error);
  process.exit(1);
});

startServer().catch((error) => {
  console.error("Server startup failed:", error);
  process.exit(1);
});