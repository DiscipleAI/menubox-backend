import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";
import cookieParser from "cookie-parser";
// Rate limiting removed for long-running sessions
import dotenv from "dotenv";
import http from "http";
import { Server } from "socket.io";

dotenv.config();

// Import routes
import authRoutes from "./routes/auth.js";
import restaurantRoutes from "./routes/restaurants.js";
import menuRoutes from "./routes/menu.js";
import orderRoutes from "./routes/orders.js";
import uploadRoutes from "./routes/upload.js";
import subscriptionRoutes from "./routes/subscriptions.js";
import analyticsRoutes from "./routes/analytics.js";
import abaQRRoutes from "./routes/abaQR.js";
import staffRoutes from "./routes/staff.js";

// Import middleware
import { errorHandler } from "./middleware/errorHandler.js";
import { authMiddleware } from "./middleware/auth.js";

// Import Prisma client
import prisma from "./lib/prisma.js";

// Import email config verification
import { verifyEmailConfig } from "./config/email.js";

const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// Rate limiting completely removed for long-running chef sessions
// No rate limiting to allow continuous monitoring

// Enhanced CORS configuration
const getAllowedOrigins = () => {
  const corsOrigin = process.env.CORS_ORIGIN || "http://localhost:5173";

  // Split multiple origins by comma if provided
  const envOrigins = corsOrigin.split(",").map((origin) => origin.trim());

  // Default origins for development
  const defaultOrigins = [
    "http://localhost:3000",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:3000",
  ];

  // Combine environment origins with defaults
  const allOrigins = [...envOrigins, ...defaultOrigins];

  console.log("🌐 CORS: Allowed origins:", allOrigins);
  return allOrigins;
};

app.use(
  cors({
    origin: getAllowedOrigins(),
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "Accept",
      "Origin",
      "Cache-Control",
    ],
    exposedHeaders: ["X-Total-Count"],
    maxAge: 86400, // 24 hours
    preflightContinue: false,
    optionsSuccessStatus: 204,
  })
);

// Body parsing middleware
// Enhanced compression
app.use(
  compression({
    level: 6,
    threshold: 1024,
    filter: (req, res) => {
      if (req.headers["x-no-compression"]) {
        return false;
      }
      return compression.filter(req, res);
    },
  })
);
// Stripe webhook route needs raw body, so handle it before JSON parsing
app.use(
  "/api/subscriptions/webhook",
  express.raw({ type: "application/json" })
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

// Logging
if (process.env.NODE_ENV !== "production") {
  app.use(morgan("dev"));
} else {
  app.use(morgan("combined"));
}

// Request tracking for monitoring
let requestCount = 0;
let activeConnections = 0;

app.use((_req, res, next) => {
  requestCount++;
  activeConnections++;

  res.on("finish", () => {
    activeConnections--;
  });

  next();
});

// Health check endpoint with load info
app.get("/health", async (_req, res) => {
  try {
    // Check database connectivity
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      status: "OK",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || "development",
      database: "connected",
      load: {
        totalRequests: requestCount,
        activeConnections: activeConnections,
        memoryUsage: process.memoryUsage(),
      },
    });
  } catch (error) {
    res.status(503).json({
      status: "ERROR",
      timestamp: new Date().toISOString(),
      database: "disconnected",
      error: error.message,
    });
  }
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/restaurants", restaurantRoutes); // Some endpoints public for customer access (categories)
app.use("/api/menu", menuRoutes); // Some endpoints public for customer access
app.use("/api/orders", orderRoutes); // Some endpoints public for customer orders
app.use("/api/upload", authMiddleware, uploadRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/analytics", authMiddleware, analyticsRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/aba-qr", abaQRRoutes);

// 404 handler
app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found",
    path: req.originalUrl,
  });
});

// Global error handler
app.use(errorHandler);

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("SIGTERM received. Shutting down gracefully...");
  process.exit(0);
});

process.on("SIGINT", () => {
  console.log("SIGINT received. Shutting down gracefully...");
  process.exit(0);
});

// Create HTTP server
const server = http.createServer(app);

// Set up Socket.IO with dynamic CORS
const io = new Server(server, {
  cors: {
    origin: getAllowedOrigins(),
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// Socket.IO connection handling
io.on("connection", (socket) => {
  console.log(`🔌 Client connected: ${socket.id}`);

  // Join restaurant room for real-time updates
  socket.on("join-restaurant", (restaurantId) => {
    if (restaurantId) {
      socket.join(`restaurant-${restaurantId}`);
      console.log(`👥 Socket ${socket.id} joined restaurant-${restaurantId}`);

      // Send confirmation back to client
      socket.emit("joined-restaurant", {
        restaurantId,
        room: `restaurant-${restaurantId}`,
        socketId: socket.id,
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Leave restaurant room
  socket.on("leave-restaurant", (restaurantId) => {
    if (restaurantId) {
      socket.leave(`restaurant-${restaurantId}`);
      console.log(`👋 Socket ${socket.id} left restaurant-${restaurantId}`);
    }
  });

  socket.on("disconnect", () => {
    console.log(`🔌 Client disconnected: ${socket.id}`);
  });
});

// Make io available to routes
app.set("io", io);

// Start server
server.listen(PORT, async () => {
  console.log(`🚀 MenuBox PostgreSQL Backend Server running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || "development"}`);
  console.log(
    `🔗 CORS Origin: ${process.env.CORS_ORIGIN || "http://localhost:5173"}`
  );
  console.log(`🗄️ Database: PostgreSQL`);
  console.log(`🔐 JWT Authentication: Enabled`);
  console.log(`🔌 Socket.IO: Enabled for real-time updates`);

  // Verify email configuration
  if (process.env.RESEND_API_KEY) {
    await verifyEmailConfig();
  } else {
    console.warn(
      "⚠️ RESEND_API_KEY not found - subscription confirmation emails will not be sent"
    );
    console.warn(
      "   Get your API key from https://resend.com and add it to your .env file"
    );
  }
});

export default app;
