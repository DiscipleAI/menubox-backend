import express from "express";
import { PrismaClient } from "@prisma/client";
import { asyncHandler } from "../middleware/errorHandler.js";
import {
  restaurantMiddleware,
  authMiddleware,
  permissionMiddleware,
} from "../middleware/auth.js";

const prisma = new PrismaClient();

const router = express.Router();

// Get dashboard analytics
router.get(
  "/:restaurantId/dashboard",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("view_dashboard"),
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;
    const { period = "7d" } = req.query;

    // Calculate date range
    const endDate = new Date();
    const startDate = new Date();

    switch (period) {
      case "1d":
        startDate.setDate(endDate.getDate() - 1);
        break;
      case "7d":
        startDate.setDate(endDate.getDate() - 7);
        break;
      case "30d":
        startDate.setDate(endDate.getDate() - 30);
        break;
      case "90d":
        startDate.setDate(endDate.getDate() - 90);
        break;
      default:
        startDate.setDate(endDate.getDate() - 7);
    }

    try {
      // Get orders in date range
      const orders = await prisma.order.findMany({
        where: {
          restaurantId,
          createdAt: {
            gte: startDate,
            lte: endDate,
          },
        },
        include: {
          items: true,
        },
      });

      let totalOrders = 0;
      let totalRevenue = 0;
      let completedOrders = 0;
      let cancelledOrders = 0;
      let averageOrderValue = 0;
      let dailyStats = {};
      let hourlyStats = {};
      let popularItems = {};
      let paymentMethods = {};

      orders.forEach((order) => {
        const orderDate = new Date(order.createdAt);
        const dayKey = orderDate.toISOString().split("T")[0];
        const hourKey = orderDate.getHours();

        totalOrders++;

        // Daily stats
        if (!dailyStats[dayKey]) {
          dailyStats[dayKey] = { orders: 0, revenue: 0 };
        }
        dailyStats[dayKey].orders++;

        // Hourly stats
        if (!hourlyStats[hourKey]) {
          hourlyStats[hourKey] = { orders: 0, revenue: 0 };
        }
        hourlyStats[hourKey].orders++;

        if (order.status === "SERVED" || order.status === "COMPLETED") {
          completedOrders++;
          const revenue = parseFloat(order.total || 0);
          totalRevenue += revenue;
          dailyStats[dayKey].revenue += revenue;
          hourlyStats[hourKey].revenue += revenue;

          // Track payment methods
          if (order.paymentMethod) {
            paymentMethods[order.paymentMethod] =
              (paymentMethods[order.paymentMethod] || 0) + 1;
          }

          // Track popular items
          if (order.items) {
            order.items.forEach((item) => {
              if (!popularItems[item.itemId]) {
                popularItems[item.itemId] = {
                  name: item.name,
                  quantity: 0,
                  revenue: 0,
                };
              }
              popularItems[item.itemId].quantity += item.quantity;
              popularItems[item.itemId].revenue +=
                parseFloat(item.price) * item.quantity;
            });
          }
        } else if (order.status === "CANCELLED") {
          cancelledOrders++;
        }
      });

      averageOrderValue =
        completedOrders > 0 ? totalRevenue / completedOrders : 0;

      // Convert popular items to sorted array
      const popularItemsArray = Object.entries(popularItems)
        .map(([id, data]) => ({ id, ...data }))
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 10);

      // Convert hourly stats to array
      const hourlyStatsArray = Array.from({ length: 24 }, (_, hour) => ({
        hour,
        orders: hourlyStats[hour]?.orders || 0,
        revenue: hourlyStats[hour]?.revenue || 0,
      }));

      res.json({
        success: true,
        data: {
          summary: {
            totalOrders,
            totalRevenue,
            completedOrders,
            cancelledOrders,
            averageOrderValue,
            completionRate:
              totalOrders > 0 ? (completedOrders / totalOrders) * 100 : 0,
          },
          dailyStats,
          hourlyStats: hourlyStatsArray,
          popularItems: popularItemsArray,
          paymentMethods,
          period,
          dateRange: {
            start: startDate.toISOString(),
            end: endDate.toISOString(),
          },
        },
      });
    } catch (error) {
      console.error("Dashboard analytics error:", error);
      throw error;
    }
  })
);

// Get revenue analytics
router.get(
  "/:restaurantId/revenue",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("view_financials"),
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;
    const { period = "30d", groupBy = "day" } = req.query;

    // Calculate date range
    const endDate = new Date();
    const startDate = new Date();

    switch (period) {
      case "7d":
        startDate.setDate(endDate.getDate() - 7);
        break;
      case "30d":
        startDate.setDate(endDate.getDate() - 30);
        break;
      case "90d":
        startDate.setDate(endDate.getDate() - 90);
        break;
      case "1y":
        startDate.setFullYear(endDate.getFullYear() - 1);
        break;
      default:
        startDate.setDate(endDate.getDate() - 30);
    }

    try {
      const ordersSnapshot = await db
        .collection("restaurants")
        .doc(restaurantId)
        .collection("orders")
        .where("createdAt", ">=", startDate)
        .where("createdAt", "<=", endDate)
        .where("status", "in", ["served", "completed"])
        .get();

      const revenueData = {};
      let totalRevenue = 0;
      let totalOrders = 0;

      ordersSnapshot.forEach((doc) => {
        const order = doc.data();
        const orderDate = order.createdAt.toDate();

        let groupKey;
        if (groupBy === "hour") {
          groupKey = `${
            orderDate.toISOString().split("T")[0]
          }-${orderDate.getHours()}`;
        } else if (groupBy === "day") {
          groupKey = orderDate.toISOString().split("T")[0];
        } else if (groupBy === "week") {
          const weekStart = new Date(orderDate);
          weekStart.setDate(orderDate.getDate() - orderDate.getDay());
          groupKey = weekStart.toISOString().split("T")[0];
        } else if (groupBy === "month") {
          groupKey = `${orderDate.getFullYear()}-${String(
            orderDate.getMonth() + 1
          ).padStart(2, "0")}`;
        }

        if (!revenueData[groupKey]) {
          revenueData[groupKey] = {
            revenue: 0,
            orders: 0,
            averageOrderValue: 0,
          };
        }

        revenueData[groupKey].revenue += order.total || 0;
        revenueData[groupKey].orders += 1;

        totalRevenue += order.total || 0;
        totalOrders += 1;
      });

      // Calculate average order values
      Object.keys(revenueData).forEach((key) => {
        revenueData[key].averageOrderValue =
          revenueData[key].orders > 0
            ? revenueData[key].revenue / revenueData[key].orders
            : 0;
      });

      // Convert to sorted array
      const revenueArray = Object.entries(revenueData)
        .map(([period, data]) => ({ period, ...data }))
        .sort((a, b) => a.period.localeCompare(b.period));

      res.json({
        success: true,
        data: {
          summary: {
            totalRevenue,
            totalOrders,
            averageOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0,
          },
          revenueData: revenueArray,
          period,
          groupBy,
          dateRange: {
            start: startDate.toISOString(),
            end: endDate.toISOString(),
          },
        },
      });
    } catch (error) {
      console.error("Revenue analytics error:", error);
      throw error;
    }
  })
);

// Get menu item performance
router.get(
  "/:restaurantId/menu-performance",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("view_menu"),
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;
    const { period = "30d" } = req.query;

    // Calculate date range
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - parseInt(period.replace("d", "")));

    try {
      const ordersSnapshot = await db
        .collection("restaurants")
        .doc(restaurantId)
        .collection("orders")
        .where("createdAt", ">=", startDate)
        .where("createdAt", "<=", endDate)
        .where("status", "in", ["served", "completed"])
        .get();

      const itemPerformance = {};

      ordersSnapshot.forEach((doc) => {
        const order = doc.data();

        if (order.items) {
          order.items.forEach((item) => {
            if (!itemPerformance[item.id]) {
              itemPerformance[item.id] = {
                id: item.id,
                name: item.name,
                totalQuantity: 0,
                totalRevenue: 0,
                orderCount: 0,
                averageQuantityPerOrder: 0,
              };
            }

            itemPerformance[item.id].totalQuantity += item.quantity;
            itemPerformance[item.id].totalRevenue += item.price * item.quantity;
            itemPerformance[item.id].orderCount += 1;
          });
        }
      });

      // Calculate averages and convert to array
      const performanceArray = Object.values(itemPerformance)
        .map((item) => ({
          ...item,
          averageQuantityPerOrder:
            item.orderCount > 0 ? item.totalQuantity / item.orderCount : 0,
          averagePrice:
            item.totalQuantity > 0 ? item.totalRevenue / item.totalQuantity : 0,
        }))
        .sort((a, b) => b.totalRevenue - a.totalRevenue);

      res.json({
        success: true,
        data: {
          items: performanceArray,
          period,
          dateRange: {
            start: startDate.toISOString(),
            end: endDate.toISOString(),
          },
        },
      });
    } catch (error) {
      console.error("Menu performance analytics error:", error);
      throw error;
    }
  })
);

// Get customer analytics
router.get(
  "/:restaurantId/customers",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("view_feedback"),
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;
    const { period = "30d" } = req.query;

    // Calculate date range
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - parseInt(period.replace("d", "")));

    try {
      const ordersSnapshot = await db
        .collection("restaurants")
        .doc(restaurantId)
        .collection("orders")
        .where("createdAt", ">=", startDate)
        .where("createdAt", "<=", endDate)
        .get();

      const customerData = {};
      const tableData = {};
      let totalCustomers = 0;
      let returningCustomers = 0;

      ordersSnapshot.forEach((doc) => {
        const order = doc.data();
        const customerId =
          order.customerPhone || order.customerName || "Anonymous";
        const tableNumber = order.tableNumber;

        // Customer analytics
        if (!customerData[customerId]) {
          customerData[customerId] = {
            id: customerId,
            name: order.customerName || "Anonymous",
            phone: order.customerPhone || "",
            totalOrders: 0,
            totalSpent: 0,
            firstOrder: order.createdAt.toDate(),
            lastOrder: order.createdAt.toDate(),
          };
          totalCustomers++;
        } else {
          returningCustomers++;
        }

        customerData[customerId].totalOrders++;
        if (order.status === "SERVED" || order.status === "COMPLETED") {
          customerData[customerId].totalSpent += order.total || 0;
        }

        if (order.createdAt.toDate() > customerData[customerId].lastOrder) {
          customerData[customerId].lastOrder = order.createdAt.toDate();
        }

        // Table analytics
        if (!tableData[tableNumber]) {
          tableData[tableNumber] = {
            tableNumber,
            totalOrders: 0,
            totalRevenue: 0,
          };
        }

        tableData[tableNumber].totalOrders++;
        if (order.status === "SERVED" || order.status === "COMPLETED") {
          tableData[tableNumber].totalRevenue += order.total || 0;
        }
      });

      // Convert to arrays and sort
      const topCustomers = Object.values(customerData)
        .sort((a, b) => b.totalSpent - a.totalSpent)
        .slice(0, 20);

      const tablePerformance = Object.values(tableData).sort(
        (a, b) => b.totalRevenue - a.totalRevenue
      );

      res.json({
        success: true,
        data: {
          summary: {
            totalCustomers,
            returningCustomers,
            newCustomers: totalCustomers - returningCustomers,
            returnRate:
              totalCustomers > 0
                ? (returningCustomers / totalCustomers) * 100
                : 0,
          },
          topCustomers,
          tablePerformance,
          period,
          dateRange: {
            start: startDate.toISOString(),
            end: endDate.toISOString(),
          },
        },
      });
    } catch (error) {
      console.error("Customer analytics error:", error);
      throw error;
    }
  })
);

// Get financial analytics for financial dashboard
router.get(
  "/:restaurantId/financial",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("view_financials"),
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;
    const { startDate: customStartDate, endDate: customEndDate } = req.query;

    // Calculate date range - use custom dates or default to today (Cambodia timezone)
    const getCambodiaTime = () => {
      const now = new Date();
      return new Date(now.toLocaleString("en-US", {timeZone: "Asia/Phnom_Penh"}));
    };

    let endDate = getCambodiaTime();
    let startDate = getCambodiaTime();

    if (customStartDate && customEndDate) {
      // Use custom date range
      startDate = new Date(customStartDate + 'T00:00:00+07:00'); // Cambodia is UTC+7
      endDate = new Date(customEndDate + 'T23:59:59+07:00');
    } else {
      // Default to today (Cambodia time) if no custom range provided
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(23, 59, 59, 999);
    }

    try {
      // Get all orders for the restaurant
      const allOrders = await prisma.order.findMany({
        where: {
          restaurantId,
        },
        include: {
          items: true,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      // Filter orders by date range
      const filteredOrders = allOrders.filter((order) => {
        const orderDate = new Date(order.createdAt);
        return orderDate >= startDate && orderDate <= endDate;
      });

      // Calculate comparison period based on selected date range
      const calculateComparisonPeriod = (startDate, endDate) => {
        const rangeDuration = endDate.getTime() - startDate.getTime();
        const comparisonEndDate = new Date(startDate.getTime() - 1); // End just before current period
        const comparisonStartDate = new Date(comparisonEndDate.getTime() - rangeDuration);
        
        return { comparisonStartDate, comparisonEndDate };
      };

      // Get comparison period
      const { comparisonStartDate, comparisonEndDate } = calculateComparisonPeriod(startDate, endDate);
      
      const comparisonOrders = allOrders.filter((order) => {
        const orderDate = new Date(order.createdAt);
        return orderDate >= comparisonStartDate && orderDate <= comparisonEndDate;
      });

      // Also keep today's data for reference (always useful)
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);

      const todayOrders = allOrders.filter((order) => {
        const orderDate = new Date(order.createdAt);
        return orderDate >= todayStart && orderDate <= todayEnd;
      });

      // Calculate revenue for paid/completed orders
      const calculateRevenue = (orders) => {
        return orders
          .filter((order) => ["SERVED", "COMPLETED"].includes(order.status))
          .reduce((total, order) => total + parseFloat(order.total || 0), 0);
      };

      // Calculate payment method stats
      const calculatePaymentMethodStats = (orders) => {
        const stats = { card: 0, cash: 0, mobile: 0, aba_payway: 0 };
        orders
          .filter((order) => ["SERVED", "COMPLETED"].includes(order.status))
          .forEach((order) => {
            if (order.paymentMethod) {
              const method = order.paymentMethod.toLowerCase();
              if (
                method.includes("aba") ||
                method.includes("payway") ||
                method.includes("aba_payway")
              ) {
                stats.aba_payway += parseFloat(order.total || 0);
              } else if (
                method.includes("card") ||
                method.includes("credit") ||
                method.includes("debit")
              ) {
                stats.card += parseFloat(order.total || 0);
              } else if (method.includes("cash")) {
                stats.cash += parseFloat(order.total || 0);
              } else if (
                method.includes("mobile") ||
                method.includes("digital") ||
                method.includes("wallet")
              ) {
                stats.mobile += parseFloat(order.total || 0);
              }
            }
          });
        return stats;
      };

      const currentRevenue = calculateRevenue(filteredOrders);
      const todayRevenue = calculateRevenue(todayOrders);
      const comparisonRevenue = calculateRevenue(comparisonOrders);
      const revenueChange =
        comparisonRevenue > 0
          ? ((currentRevenue - comparisonRevenue) / comparisonRevenue) * 100
          : currentRevenue > 0 ? 100 : 0;

      // Calculate order status breakdown
      const totalOrders = filteredOrders.length;
      const paidOrders = filteredOrders.filter((order) =>
        ["SERVED", "COMPLETED"].includes(order.status)
      ).length;
      const pendingOrders = filteredOrders.filter(
        (order) => order.status === "PENDING"
      ).length;
      const cancelledOrders = filteredOrders.filter(
        (order) => order.status === "CANCELLED"
      ).length;
      const preparingOrders = filteredOrders.filter(
        (order) => ["PREPARING", "READY"].includes(order.status)
      ).length;
      const failedOrders = filteredOrders.filter(
        (order) => order.status === "FAILED"
      ).length;
      
      // Debug: log status distribution
      console.log('Order Status Breakdown:', {
        total: totalOrders,
        paid: paidOrders,
        pending: pendingOrders,
        cancelled: cancelledOrders,
        preparing: preparingOrders,
        failed: failedOrders,
        statusCounts: filteredOrders.reduce((acc, order) => {
          acc[order.status] = (acc[order.status] || 0) + 1;
          return acc;
        }, {})
      });
      
      const averageOrderValue =
        paidOrders > 0 ? currentRevenue / paidOrders : 0;

      const paymentMethods = calculatePaymentMethodStats(filteredOrders);

      // Generate daily revenue data for charts based on selected date range
      const generateDailyRevenueData = (orders, startDate, endDate) => {
        const dailyData = [];
        const currentDate = new Date(startDate);
        const finalDate = new Date(endDate);
        
        // Generate data for each day in the selected range
        while (currentDate <= finalDate) {
          const dayStart = new Date(currentDate);
          dayStart.setHours(0, 0, 0, 0);
          
          const dayEnd = new Date(currentDate);
          dayEnd.setHours(23, 59, 59, 999);
          
          const dayOrders = orders.filter((order) => {
            const orderDate = new Date(order.createdAt);
            return orderDate >= dayStart && orderDate <= dayEnd &&
                   ["SERVED", "COMPLETED"].includes(order.status);
          });
          
          const revenue = dayOrders.reduce((sum, order) => sum + parseFloat(order.total || 0), 0);
          
          dailyData.push({
            date: currentDate.toISOString().split('T')[0],
            revenue,
            orders: dayOrders.length,
            averageOrderValue: dayOrders.length > 0 ? revenue / dayOrders.length : 0,
          });
          
          // Move to next day
          currentDate.setDate(currentDate.getDate() + 1);
        }
        
        return dailyData;
      };

      // Generate hourly distribution data
      const generateHourlyData = (orders) => {
        const hourlyStats = {};
        
        // Initialize all hours
        for (let i = 0; i < 24; i++) {
          hourlyStats[i] = { orders: 0, revenue: 0 };
        }
        
        orders
          .filter((order) => ["SERVED", "COMPLETED"].includes(order.status))
          .forEach((order) => {
            const orderDate = new Date(order.createdAt);
            const hour = orderDate.getHours();
            
            hourlyStats[hour].orders++;
            hourlyStats[hour].revenue += parseFloat(order.total || 0);
          });
        
        return Object.entries(hourlyStats).map(([hour, data]) => ({
          hour: parseInt(hour),
          orders: data.orders,
          revenue: data.revenue,
        }));
      };


      // Generate chart data using selected date range
      const dailyRevenueData = generateDailyRevenueData(allOrders, startDate, endDate);
      const hourlyData = generateHourlyData(filteredOrders);

      // Transform orders to frontend format (lowercase status)
      const transformedOrders = filteredOrders.map((order) => ({
        ...order,
        status: order.status,
        total: parseFloat(order.total),
        subtotal: parseFloat(order.subtotal),
        tax: parseFloat(order.tax),
        orderType: order.tableId ? "dine-in" : "remote",
        items: order.items.map((item) => ({
          ...item,
          price: parseFloat(item.price),
          totalPrice: parseFloat(item.totalPrice),
        })),
      }));

      res.json({
        success: true,
        data: {
          orders: transformedOrders,
          stats: {
            currentRevenue,
            todayRevenue,
            revenueChange,
            totalOrders,
            paidOrders,
            pendingOrders,
            cancelledOrders,
            preparingOrders,
            failedOrders,
            averageOrderValue,
            paymentMethods,
            // Additional context for frontend
            periodRevenue: currentRevenue, // Revenue for the selected period
            comparisonRevenue,
            periodLabel: customStartDate && customEndDate ? 'Selected Period' : 'Today',
            comparisonLabel: 'Previous Period',
          },
          chartData: {
            dailyRevenue: dailyRevenueData,
            hourlyDistribution: hourlyData,
          },
          dateRange: {
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString(),
            period: customStartDate && customEndDate ? 'custom' : 'default',
            isCustomRange: !!(customStartDate && customEndDate),
            dayCount: Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)),
          },
        },
      });
    } catch (error) {
      console.error("Error fetching financial analytics:", error);
      res.status(500).json({
        success: false,
        message: "Failed to fetch financial analytics",
        error: error.message,
      });
    }
  })
);

export default router;
