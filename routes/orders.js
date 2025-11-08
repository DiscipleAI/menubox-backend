import express from "express";
import { body, validationResult } from "express-validator";
import prisma, { handlePrismaError } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import {
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware,
} from "../middleware/auth.js";

const router = express.Router();

// Helper function to transform order data for frontend compatibility
const transformOrder = (order) => ({
  ...order,
  subtotal: parseFloat(order.subtotal),
  tax: parseFloat(order.tax),
  total: parseFloat(order.total),
  status: order.status, // Convert status back to lowercase for frontend compatibility
  orderType: order.tableId ? "dine-in" : "remote", // Derive orderType from tableId
  items:
    order.items?.map((item) => ({
      ...item,
      price: parseFloat(item.price),
      totalPrice: parseFloat(item.totalPrice),
    })) || [],
});

// Create order (public endpoint for customers)
router.post(
  "/:restaurantId",
  [
    body("orderType").isIn(["DINE_IN", "REMOTE", "dine-in", "remote"]),
    body("tableNumber")
      .if(
        (value, { req }) =>
          req.body.orderType === "DINE_IN" || req.body.orderType === "dine-in"
      )
      .trim()
      .isLength({ min: 1 }),
    body("customerLocation")
      .if(
        (value, { req }) =>
          req.body.orderType === "REMOTE" || req.body.orderType === "remote"
      )
      .isObject(),
    body("customerLocation.lat")
      .if(
        (value, { req }) =>
          req.body.orderType === "REMOTE" || req.body.orderType === "remote"
      )
      .isFloat(),
    body("customerLocation.lng")
      .if(
        (value, { req }) =>
          req.body.orderType === "REMOTE" || req.body.orderType === "remote"
      )
      .isFloat(),
    body("customerLocation.address")
      .if(
        (value, { req }) =>
          req.body.orderType === "REMOTE" || req.body.orderType === "remote"
      )
      .trim()
      .isLength({ min: 1 }),
    body("customerName").optional().trim(),
    body("customerPhone")
      .if(
        (value, { req }) =>
          req.body.orderType === "REMOTE" || req.body.orderType === "remote"
      )
      .trim()
      .isLength({ min: 1 }),
    body("customerPhone")
      .if(
        (value, { req }) =>
          req.body.orderType === "DINE_IN" || req.body.orderType === "dine-in"
      )
      .optional()
      .trim(),
    body("items").isArray().notEmpty(),
    body("items.*.id").trim().isLength({ min: 1 }),
    body("items.*.name").trim().isLength({ min: 1 }),
    body("items.*.price").isFloat({ min: 0 }),
    body("items.*.quantity").isInt({ min: 1 }),
    body("items.*.selectedOptions").optional().isArray(),
    body("total").isFloat({ min: 0 }),
    body("instructions").optional().trim(),
    body("deliveryInstructions")
      .if(
        (value, { req }) =>
          req.body.orderType === "REMOTE" || req.body.orderType === "remote"
      )
      .optional()
      .trim(),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log("Order validation failed:", {
        restaurantId: req.params.restaurantId,
        requestBody: req.body,
        validationErrors: errors.array(),
      });
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const { restaurantId } = req.params;
    const {
      orderType,
      tableNumber,
      customerLocation,
      customerName,
      customerPhone,
      items,
      total,
      subtotal,
      tax,
      tip,
      serviceCharge,
      instructions,
      specialInstructions,
      deliveryInstructions,
      customerIP,
      // Payment information (for pre-paid orders like remote orders)
      paymentStatus,
      paymentMethod,
      transactionId,
      paidAt,
    } = req.body;

    // Verify restaurant exists
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });
    if (!restaurant) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found",
      });
    }

    const restaurantData = restaurant;

    // Normalize orderType to lowercase for consistent comparison
    const normalizedOrderType = orderType.toLowerCase();

    // For remote orders, check if remote ordering is enabled
    if (normalizedOrderType === "remote") {
      if (!restaurantData.enableRemoteOrdering) {
        return res.status(400).json({
          success: false,
          message: "Remote ordering is not enabled for this restaurant",
        });
      }

      // Remote order validation passed
    }

    // For dine-in orders, verify table exists
    let tableId = null;
    if (normalizedOrderType === "dine-in") {
      console.log("Verifying table exists:", {
        restaurantId,
        tableNumber,
        tableNumberType: typeof tableNumber,
      });

      // Find table by table number
      const table = await prisma.table.findFirst({
        where: {
          restaurantId,
          tableNumber: tableNumber.toString(),
        },
      });

      if (!table) {
        console.log("Table not found, fetching all tables for debugging");
        const allTables = await prisma.table.findMany({
          where: { restaurantId },
          select: {
            id: true,
            tableNumber: true,
            capacity: true,
            isActive: true,
          },
        });

        console.log("All tables in restaurant:", allTables);

        return res.status(400).json({
          success: false,
          message: "Table not found",
          debug: {
            searchedTableNumber: tableNumber,
            availableTables: allTables,
          },
        });
      }

      tableId = table.id;

      console.log("Table found successfully");
    }

    // Generate order number
    const orderNumber = `ORD${Date.now().toString().slice(-6)}`;

    // Create order in PostgreSQL
    const newOrder = await prisma.order.create({
      data: {
        restaurantId,
        tableId: normalizedOrderType === "dine-in" ? tableId : null,
        tableNumber: normalizedOrderType === "dine-in" ? tableNumber : null,
        customerName: customerName || "Guest",
        customerPhone: customerPhone || "",
        customerLocation:
          normalizedOrderType === "remote" ? customerLocation : null,
        subtotal: parseFloat(subtotal || 0),
        tax: parseFloat(tax || 0),
        total: parseFloat(total),
        specialInstructions: specialInstructions || instructions || "",
        status: paymentStatus === "paid" ? "CONFIRMED" : "PENDING", // If already paid, mark as confirmed
        paymentStatus: paymentStatus || "pending", // Use provided payment status or default to pending
        paymentMethod: paymentMethod || null,
        transactionId: transactionId || null,
        paidAt: paidAt ? new Date(paidAt) : null,
        items: {
          create: items.map((item) => ({
            itemId: item.id,
            name: item.name,
            price: parseFloat(item.price),
            quantity: item.quantity,
            totalPrice: parseFloat(item.price) * item.quantity,
            specialInstructions: item.notes || "",
            selectedOptions: item.selectedOptions || [],
          })),
        },
      },
      include: {
        items: {
          include: {
            menuItem: true,
          },
        },
        table: true,
      },
    });

    // Transform order to convert Decimal fields to numbers and add orderType
    const transformedOrder = transformOrder(newOrder);

    // Emit real-time event for new order
    const io = req.app.get("io");
    if (io) {
      console.log(`📡 Emitting new order event to restaurant-${restaurantId}`);
      io.to(`restaurant-${restaurantId}`).emit("new-order", {
        type: "ORDER_CREATED",
        order: transformedOrder,
        timestamp: new Date().toISOString(),
      });

      // Also emit notification event
      io.to(`restaurant-${restaurantId}`).emit("notification", {
        type: "new_order",
        title: "New Order Received",
        message: `Order #${transformedOrder.id.slice(-6)} from ${
          transformedOrder.orderType === "dine-in"
            ? `Table ${transformedOrder.tableNumber}`
            : transformedOrder.customerName || "Customer"
        }`,
        order: transformedOrder,
        timestamp: new Date().toISOString(),
      });
    }

    res.status(201).json({
      success: true,
      message: "Order created successfully",
      data: transformedOrder,
    });
  })
);

// Test endpoint to manually trigger notifications (development only)
router.post(
  "/test-notification/:restaurantId",
  asyncHandler(async (req, res) => {
    if (process.env.NODE_ENV === "production") {
      return res.status(404).json({ error: "Not found" });
    }

    const { restaurantId } = req.params;
    const io = req.app.get("io");

    if (io) {
      console.log(`🧪 Sending test notification to restaurant-${restaurantId}`);

      // Emit test new order notification
      io.to(`restaurant-${restaurantId}`).emit("new-order", {
        type: "ORDER_CREATED",
        order: {
          id: `test-order-${Date.now()}`,
          restaurantId,
          tableNumber: "Test Table",
          customerName: "Test Customer",
          total: 25.99,
          status: "PENDING",
          orderType: "dine-in",
          createdAt: new Date().toISOString(),
        },
        timestamp: new Date().toISOString(),
      });

      // Emit test notification
      io.to(`restaurant-${restaurantId}`).emit("notification", {
        type: "new_order",
        title: "Test Order Received",
        message: "Test Order #123456 from Test Table",
        timestamp: new Date().toISOString(),
      });

      res.json({
        success: true,
        message: "Test notification sent",
        restaurantId,
      });
    } else {
      res.status(500).json({
        success: false,
        message: "Socket.IO not available",
      });
    }
  })
);

// Get single order by ID (public endpoint for payment page)
router.get(
  "/order/:orderId",
  asyncHandler(async (req, res) => {
    const { orderId } = req.params;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            menuItem: true,
          },
        },
        table: true,
      },
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.json({
      success: true,
      data: transformOrder(order),
    });
  })
);

// Debug endpoint to check orders in database (development only)
router.get(
  "/debug/:restaurantId",
  asyncHandler(async (req, res) => {
    if (process.env.NODE_ENV === "production") {
      return res.status(404).json({ error: "Not found" });
    }

    const { restaurantId } = req.params;

    try {
      // Get all orders for this restaurant (no auth required for debug)
      const orders = await prisma.order.findMany({
        where: {
          restaurantId,
        },
        include: {
          items: {
            include: {
              menuItem: true,
            },
          },
          table: true,
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 10,
      });

      const transformedOrders = orders.map(transformOrder);

      res.json({
        success: true,
        message: `Found ${transformedOrders.length} orders in database`,
        data: transformedOrders,
        restaurantId,
      });
    } catch (error) {
      console.error("Debug endpoint error:", error);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  })
);

// Get orders for restaurant (authenticated)
router.get(
  "/:restaurantId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("view_orders"),
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;
    const { status, date, startDate, endDate, limit = 50 } = req.query;

    console.log(
      "📊 Getting orders for restaurant:",
      restaurantId,
      "with params:",
      req.query
    );

    // Build where conditions
    const whereConditions = {
      restaurantId,
    };

    // Filter by status if specified
    if (status) {
      whereConditions.status = status.toUpperCase();
    }

    // Handle date filtering - support both single date and date range
    if (date) {
      // Legacy single date support
      const singleStartDate = new Date(date);
      const singleEndDate = new Date(date);
      singleEndDate.setDate(singleEndDate.getDate() + 1);

      whereConditions.createdAt = {
        gte: singleStartDate,
        lt: singleEndDate,
      };
    } else if (startDate || endDate) {
      // New date range support
      const dateFilter = {};
      
      if (startDate) {
        const start = new Date(startDate);
        // Start of the day in local timezone
        start.setHours(0, 0, 0, 0);
        dateFilter.gte = start;
      }
      
      if (endDate) {
        const end = new Date(endDate);
        // End of the day in local timezone
        end.setHours(23, 59, 59, 999);
        dateFilter.lte = end;
      }
      
      if (Object.keys(dateFilter).length > 0) {
        whereConditions.createdAt = dateFilter;
      }
    }

    const orders = await prisma.order.findMany({
      where: whereConditions,
      include: {
        items: {
          include: {
            menuItem: true,
          },
        },
        table: true,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: parseInt(limit),
    });

    // Transform orders to convert Decimal fields to numbers and add orderType
    const transformedOrders = orders.map(transformOrder);

    console.log(
      `📊 Found ${transformedOrders.length} orders for restaurant ${restaurantId}`
    );

    res.json({
      success: true,
      data: transformedOrders,
    });
  })
);

// Get single order
router.get(
  "/:restaurantId/:orderId",
  asyncHandler(async (req, res) => {
    const { restaurantId, orderId } = req.params;

    const order = await prisma.order.findFirst({
      where: {
        id: orderId,
        restaurantId,
      },
      include: {
        items: {
          include: {
            menuItem: true,
          },
        },
        table: true,
      },
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    // Transform order to convert Decimal fields to numbers and add orderType
    const transformedOrder = transformOrder(order);

    res.json({
      success: true,
      data: transformedOrder,
    });
  })
);

// Update order status
router.patch(
  "/:restaurantId/:orderId/status",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("update_order_status"),
  [
    body("status").isIn([
      "pending",
      "confirmed",
      "preparing",
      "ready",
      "served",
      "cancelled",
      "completed",
      "PENDING",
      "CONFIRMED",
      "PREPARING",
      "READY",
      "SERVED",
      "CANCELLED",
      "COMPLETED",
    ]),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const { orderId } = req.params;
    const { status } = req.body;

    const updateData = {
      status: status.toUpperCase(),
    };

    // Set timestamps based on status
    if (status.toLowerCase() === "ready") {
      updateData.actualReadyTime = new Date();
    }

    if (status.toLowerCase() === "served") {
      updateData.servedTime = new Date();
    }

    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: updateData,
      include: {
        items: {
          include: {
            menuItem: true,
          },
        },
        table: true,
      },
    });

    // Transform order to convert Decimal fields to numbers and add orderType
    const transformedOrder = transformOrder(updatedOrder);

    // Emit real-time event for order status update
    const io = req.app.get("io");
    if (io) {
      const emitTimestamp = new Date().toISOString();
      console.log(
        `📡 [${emitTimestamp}] IMMEDIATELY Emitting order status update to restaurant-${updatedOrder.restaurantId}`
      );
      console.log(
        `📡 [${emitTimestamp}] Order ID: ${transformedOrder.id}, Status: ${status}`
      );

      io.to(`restaurant-${updatedOrder.restaurantId}`).emit("order-updated", {
        type: "ORDER_STATUS_UPDATED",
        order: transformedOrder,
        previousStatus: req.body.previousStatus, // If provided
        newStatus: status.toUpperCase(),
        timestamp: emitTimestamp,
      });

      console.log(`📡 [${emitTimestamp}] WebSocket event SENT successfully`);

      // Emit notifications for ready and cancelled orders
      if (status.toUpperCase() === "READY") {
        io.to(`restaurant-${updatedOrder.restaurantId}`).emit("notification", {
          type: "order_ready",
          title: "Order Ready",
          message: `Order #${transformedOrder.id.slice(-6)} is ready!`,
          order: transformedOrder,
          timestamp: new Date().toISOString(),
        });
      } else if (status.toUpperCase() === "CANCELLED") {
        io.to(`restaurant-${updatedOrder.restaurantId}`).emit("notification", {
          type: "order_status",
          title: "Order Cancelled",
          message: `Order #${transformedOrder.id.slice(-6)} has been cancelled`,
          order: transformedOrder,
          timestamp: new Date().toISOString(),
        });
      }
    }

    res.json({
      success: true,
      message: "Order status updated successfully",
      data: transformedOrder,
    });
  })
);

// Update payment status
router.patch(
  "/:restaurantId/:orderId/payment",
  authMiddleware,
  restaurantMiddleware,
  [
    body("paymentStatus").isIn([
      "pending",
      "paid",
      "completed",
      "failed",
      "refunded",
      "PENDING",
      "PAID",
      "COMPLETED",
      "FAILED",
      "REFUNDED",
    ]),
    body("paymentMethod").optional().trim(),
    body("transactionId").optional().trim(),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const { orderId } = req.params;
    const { paymentStatus, paymentMethod, transactionId } = req.body;

    const updateData = {
      paymentStatus: paymentStatus.toLowerCase(), // Keep payment status lowercase
    };

    if (paymentMethod) updateData.paymentMethod = paymentMethod;
    if (transactionId) updateData.transactionId = transactionId;

    // Set paidAt timestamp for completed/paid payments
    if (["paid", "completed"].includes(paymentStatus.toLowerCase())) {
      updateData.paidAt = new Date();
    }

    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: updateData,
      include: {
        items: {
          include: {
            menuItem: true,
          },
        },
        table: true,
      },
    });

    res.json({
      success: true,
      message: "Payment status updated successfully",
      data: transformOrder(updatedOrder),
    });
  })
);

// Add order instructions
router.patch(
  "/:restaurantId/:orderId/instructions",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("update_order_status"),
  [body("instructions").trim()],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const { orderId } = req.params;
    const { instructions } = req.body;

    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: { instructions },
      include: {
        items: {
          include: {
            menuItem: true,
          },
        },
        table: true,
      },
    });

    res.json({
      success: true,
      message: "Order instructions updated successfully",
      data: updatedOrder,
    });
  })
);

// Cancel order
router.delete(
  "/:restaurantId/:orderId",
  authMiddleware,
  restaurantMiddleware,
  asyncHandler(async (req, res) => {
    const { orderId } = req.params;

    const cancelledOrder = await prisma.order.update({
      where: { id: orderId },
      data: {
        status: "CANCELLED",
      },
      include: {
        items: {
          include: {
            menuItem: true,
          },
        },
        table: true,
      },
    });

    res.json({
      success: true,
      message: "Order cancelled successfully",
      data: cancelledOrder,
    });
  })
);

// Get order statistics
router.get(
  "/:restaurantId/stats/summary",
  authMiddleware,
  restaurantMiddleware,
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;
    const { startDate, endDate } = req.query;

    // Build where conditions for date filtering
    const whereConditions = {
      restaurantId,
    };

    if (startDate || endDate) {
      whereConditions.createdAt = {};
      if (startDate) {
        whereConditions.createdAt.gte = new Date(startDate);
      }
      if (endDate) {
        whereConditions.createdAt.lte = new Date(endDate);
      }
    }

    const orders = await prisma.order.findMany({
      where: whereConditions,
      select: {
        status: true,
        total: true,
      },
    });

    let totalOrders = orders.length;
    let totalRevenue = 0;
    let statusCounts = {
      PENDING: 0,
      CONFIRMED: 0,
      PREPARING: 0,
      READY: 0,
      SERVED: 0,
      CANCELLED: 0,
    };

    orders.forEach((order) => {
      if (order.status !== "CANCELLED") {
        totalRevenue += parseFloat(order.total || 0);
      }

      statusCounts[order.status] = (statusCounts[order.status] || 0) + 1;
    });

    res.json({
      success: true,
      data: {
        totalOrders,
        totalRevenue,
        statusCounts,
        averageOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0,
      },
    });
  })
);

// Get orders for cashier dashboard (ready orders and payment processing)
router.get(
  "/:restaurantId/cashier",
  authMiddleware,
  restaurantMiddleware,
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;

    // Get orders that are ready for payment or need cashier attention
    const orders = await prisma.order.findMany({
      where: {
        restaurantId,
        OR: [
          { status: "READY" }, // Orders ready to be served
          { status: "SERVED" }, // Orders that might need payment processing
          {
            AND: [
              { status: { in: ["PENDING", "CONFIRMED"] } },
              { paymentStatus: "pending" },
            ],
          }, // Unpaid orders
        ],
      },
      include: {
        items: true,
        table: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    // Transform orders for frontend compatibility
    const transformedOrders = orders.map(transformOrder);

    res.json({
      success: true,
      data: transformedOrders,
    });
  })
);

export default router;
