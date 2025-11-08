import express from "express";
import { body, validationResult } from "express-validator";
import { PrismaClient } from "@prisma/client";
import abaQRService from "../services/abaQRService.js";

const router = express.Router();
const prisma = new PrismaClient();

/**
 * Test ABA PayWay connectivity
 * GET /api/aba-qr/test-connection
 */
router.get("/test-connection", async (req, res) => {
  try {
    console.log("🔍 Testing ABA PayWay connectivity...");

    const isConnected = await abaQRService.testConnectivity();

    res.json({
      success: true,
      connected: isConnected,
      config: {
        merchantId: process.env.ABA_MERCHANT_ID,
        baseUrl: process.env.ABA_BASE_URL,
        hasApiKey: !!process.env.ABA_API_KEY,
      },
      message: isConnected
        ? "ABA PayWay is reachable"
        : "ABA PayWay connectivity issues detected",
    });
  } catch (error) {
    console.error("❌ Connection test error:", error);
    res.status(500).json({
      success: false,
      connected: false,
      error: error.message,
    });
  }
});

/**
 * Generate QR code for cashier payment
 * POST /api/aba-qr/generate
 */
router.post(
  "/generate",
  [
    body("amount")
      .isFloat({ min: 0.01 })
      .withMessage("Amount must be greater than 0.01"),
    body("currency")
      .optional()
      .isIn(["USD", "KHR"])
      .withMessage("Currency must be USD or KHR"),
    body("restaurantId").notEmpty().withMessage("Restaurant ID is required"),
  ],
  async (req, res) => {
    try {
      // Check validation errors
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors: errors.array(),
        });
      }

      const {
        amount,
        currency = "USD",
        restaurantId,
        customerInfo = {},
        description = "Cashier Payment",
        items,
      } = req.body;

      // Validate amount
      try {
        abaQRService.validateAmount(amount, currency);
      } catch (error) {
        return res.status(400).json({
          success: false,
          message: error.message,
        });
      }

      // Generate unique transaction ID (max 20 chars, only letters, numbers, hyphens)
      const timestamp = Date.now().toString().slice(-8); // Last 8 digits
      const randomStr = Math.random()
        .toString(36)
        .substring(2, 6)
        .toUpperCase(); // 4 random chars
      const transactionId = `QR-${timestamp}-${randomStr}`; // Format: QR-12345678-ABCD (16 chars)

      // Validate transaction ID format
      if (transactionId.length > 20) {
        throw new Error("Transaction ID too long");
      }
      if (!/^[A-Za-z0-9-]+$/.test(transactionId)) {
        throw new Error("Transaction ID contains invalid characters");
      }

      console.log(`💳 Generating QR for cashier payment: ${transactionId}`);

      // Fetch restaurant ABA credentials
      const restaurant = await prisma.restaurant.findUnique({
        where: { id: restaurantId },
        select: { abaMerchantId: true, abaApiKey: true, name: true },
      });

      if (!restaurant) {
        return res.status(404).json({
          success: false,
          message: "Restaurant not found",
        });
      }

      // Check if restaurant has ABA credentials configured
      if (!restaurant.abaMerchantId || !restaurant.abaApiKey) {
        return res.status(400).json({
          success: false,
          message:
            "ABA PayWay not configured for this restaurant. Please configure your ABA Merchant ID and API Key in restaurant settings.",
          requiresConfiguration: true,
        });
      }

      // Create ABA service instance with restaurant-specific credentials
      const restaurantAbaService = new (
        await import("../services/abaQRService.js")
      ).ABAQRService(restaurant);

      // Verify credentials are valid
      if (!restaurantAbaService.hasValidCredentials()) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid ABA PayWay credentials configured. Please check your Merchant ID and API Key.",
          requiresConfiguration: true,
        });
      }

      console.log(restaurant);

      // Generate QR code
      const qrResult = await restaurantAbaService.generateQR({
        amount,
        currency,
        transactionId,
        customerInfo,
        items: items || [
          {
            name: description,
            quantity: 1,
            price: amount,
          },
        ],
        lifetime: 30, // 30 minutes
      });

      if (!qrResult.success) {
        return res.status(400).json({
          success: false,
          message: "QR generation failed",
          error: qrResult.error,
          details: qrResult.details,
        });
      }

      // Store transaction in database with enhanced data for cashier dashboard tracing
      const abaTransaction = await prisma.abaTransaction.create({
        data: {
          transactionId: transactionId,
          restaurantId: restaurantId,
          amount: parseFloat(amount),
          currency: currency.toUpperCase(),
          status: "PENDING",
          customerInfo: JSON.stringify({
            ...customerInfo,
            // Add additional tracking info
            paymentType: "cashier_qr",
            generatedAt: new Date().toISOString(),
            userAgent: req.headers["user-agent"] || "Unknown",
            ipAddress: req.ip || req.connection.remoteAddress || "Unknown",
          }),
          description: description,
          qrData: JSON.stringify({
            ...qrResult.data,
            // Add metadata for better tracking
            generationSource: "cashier_dashboard",
            requestedBy: "cashier",
            items: items || [],
          }),
          expiresAt: new Date(qrResult.data.expiresAt),
          // createdAt and updatedAt are handled automatically by Prisma
        },
      });

      console.log(`💾 ABA transaction saved to database:`, {
        id: abaTransaction.id,
        transactionId: transactionId,
        amount: parseFloat(amount),
        currency: currency.toUpperCase(),
        restaurantId: restaurantId,
      });

      console.log(`✅ QR code generated successfully: ${transactionId}`);

      res.json({
        success: true,
        message: "QR code generated successfully",
        data: {
          transactionId: transactionId,
          qrString: qrResult.data.qrString,
          qrImage: qrResult.data.qrImage,
          deepLink: qrResult.data.deepLink,
          appStore: qrResult.data.appStore,
          playStore: qrResult.data.playStore,
          amount: qrResult.data.amount,
          currency: qrResult.data.currency,
          expiresAt: qrResult.data.expiresAt,
        },
      });
    } catch (error) {
      console.error("❌ Error generating QR code:", error);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: error.message,
      });
    }
  }
);

/**
 * Handle ABA PayWay callback
 * POST /api/aba-qr/callback
 */
router.post("/callback", async (req, res) => {
  try {
    console.log("📞 Received ABA PayWay callback:", req.body);

    // Verify callback
    const verificationResult = abaQRService.verifyCallback(req.body);

    if (!verificationResult.success) {
      console.error(
        "❌ Callback verification failed:",
        verificationResult.error
      );
      return res.status(400).json({
        success: false,
        message: "Callback verification failed",
      });
    }

    const { transactionId, status, isPaid, approvalCode } = verificationResult;

    // Update transaction in database with comprehensive payment data
    const updatedTransaction = await prisma.abaTransaction.update({
      where: { transactionId: transactionId },
      data: {
        status: isPaid ? "COMPLETED" : "FAILED",
        approvalCode: approvalCode,
        paidAt: isPaid ? new Date() : null,
        callbackData: JSON.stringify({
          ...req.body,
          // Add callback metadata for better tracking
          callbackReceivedAt: new Date().toISOString(),
          callbackSource: "aba_payway",
          verificationStatus: "verified",
          paymentConfirmed: isPaid,
        }),
        // updatedAt is handled automatically by Prisma
      },
    });

    if (isPaid) {
      console.log(`✅ Payment completed for transaction ${transactionId}`);

      // Parse customer info and QR data for better tracking
      let customerInfo = {};
      let qrData = {};
      try {
        customerInfo = JSON.parse(updatedTransaction.customerInfo || "{}");
        qrData = JSON.parse(updatedTransaction.qrData || "{}");
      } catch (e) {
        console.warn("Failed to parse transaction data:", e);
      }

      // Check if this is a customer order payment (not just cashier QR)
      const orderIdFromDescription =
        updatedTransaction.description?.match(/Order #(.+)/)?.[1];

      if (orderIdFromDescription) {
        // Check if this is a temporary order ID (starts with "temp_")
        const isTempOrder = orderIdFromDescription.startsWith("temp_");

        if (isTempOrder) {
          // For temporary orders, the actual order will be created by the frontend after payment success
          // We just need to mark the ABA transaction as completed
          console.log(
            `✅ Temporary order ${orderIdFromDescription} payment completed - order will be created by frontend`
          );
        } else {
          // This is a real order payment - update the order with payment details
          try {
            const order = await prisma.order.findUnique({
              where: { id: orderIdFromDescription },
            });

            if (order) {
              await prisma.order.update({
                where: { id: orderIdFromDescription },
                data: {
                  status: "CONFIRMED", // Update order status to confirmed when payment is completed
                  paymentStatus: "paid",
                  paymentMethod: "aba_payway",
                  transactionId: transactionId,
                  paidAt: new Date(),
                },
              });

              // Get comprehensive transaction details from ABA PayWay
              let comprehensiveDetails = null;
              try {
                const restaurantForSvc = await prisma.restaurant.findUnique({
                  where: { id: updatedTransaction.restaurantId },
                  select: { abaMerchantId: true, abaApiKey: true },
                });
                const { ABAQRService } = await import(
                  "../services/abaQRService.js"
                );
                const svc = new ABAQRService(restaurantForSvc);
                const detailsResult = await svc.getTransactionDetails(
                  transactionId
                );
                if (detailsResult.success) {
                  comprehensiveDetails = detailsResult.data;
                }
              } catch (error) {
                console.warn(
                  "Failed to get comprehensive transaction details:",
                  error
                );
              }

              // Create detailed payment transaction record for the order
              await prisma.paymentTransaction.create({
                data: {
                  id: transactionId,
                  orderId: orderIdFromDescription,
                  restaurantId: updatedTransaction.restaurantId,
                  amount: updatedTransaction.amount,
                  currency: updatedTransaction.currency,
                  paymentMethod: "ABA_PAYWAY",
                  status: "COMPLETED",
                  paidAt: new Date(),

                  // Store comprehensive ABA PayWay details if available
                  ...(comprehensiveDetails && {
                    paymentStatusCode: comprehensiveDetails.paymentStatusCode,
                    originalAmount: comprehensiveDetails.originalAmount,
                    originalCurrency: comprehensiveDetails.originalCurrency,
                    paymentAmount: comprehensiveDetails.paymentAmount,
                    paymentCurrency: comprehensiveDetails.paymentCurrency,
                    totalAmount: comprehensiveDetails.totalAmount,
                    refundAmount: comprehensiveDetails.refundAmount,
                    discountAmount: comprehensiveDetails.discountAmount,
                    approvalCode: comprehensiveDetails.approvalCode,
                    transactionDate: comprehensiveDetails.transactionDate,
                    customerFirstName: comprehensiveDetails.customerFirstName,
                    customerLastName: comprehensiveDetails.customerLastName,
                    customerEmail: comprehensiveDetails.customerEmail,
                    customerPhone: comprehensiveDetails.customerPhone,
                    bankRef: comprehensiveDetails.bankRef,
                    paymentType: comprehensiveDetails.paymentType,
                    payerAccount: comprehensiveDetails.payerAccount,
                    bankName: comprehensiveDetails.bankName,
                    cardSource: comprehensiveDetails.cardSource,
                    transactionOperations: JSON.stringify(
                      comprehensiveDetails.transactionOperations
                    ),
                    detailsData: JSON.stringify(comprehensiveDetails),
                  }),

                  callbackData: JSON.stringify({
                    abaTransactionId: transactionId,
                    approvalCode: approvalCode,
                    customerInfo: customerInfo,
                    qrData: qrData,
                    paymentType: "customer_order",
                    completedAt: new Date().toISOString(),
                    verificationResult: verificationResult,
                    callbackData: req.body,
                  }),
                },
              });

              console.log(
                `✅ Order ${orderIdFromDescription} payment updated successfully`
              );
            } else {
              console.warn(
                `⚠️ Order ${orderIdFromDescription} not found for payment update`
              );
            }
          } catch (error) {
            console.error(`❌ Error updating order payment:`, error);
          }
        }
      } else {
        // This is a cashier QR payment - create a payment transaction record
        try {
          const paymentRecord = await prisma.paymentTransaction.create({
            data: {
              id: transactionId, // Use ABA transaction ID as payment ID
              orderId: `CASHIER-${transactionId}`, // Create a virtual order ID for cashier payments
              restaurantId: updatedTransaction.restaurantId,
              amount: updatedTransaction.amount,
              currency: updatedTransaction.currency,
              paymentMethod: "ABA_PAYWAY",
              status: "COMPLETED",
              paidAt: new Date(),
              callbackData: JSON.stringify({
                abaTransactionId: transactionId,
                approvalCode: approvalCode,
                customerInfo: customerInfo,
                qrData: qrData,
                paymentType: "cashier_qr",
                completedAt: new Date().toISOString(),
                verificationResult: verificationResult,
              }),
            },
          });

          console.log(`💾 Payment record created for cashier dashboard:`, {
            paymentId: paymentRecord.id,
            orderId: paymentRecord.orderId,
            amount: paymentRecord.amount,
            currency: paymentRecord.currency,
          });
        } catch (paymentRecordError) {
          console.error(
            `❌ Failed to create payment record:`,
            paymentRecordError
          );
          // Don't fail the callback if payment record creation fails
        }
      }

      // Emit real-time event for payment completion with enhanced data
      const io = req.app.get("io");
      if (io) {
        io.to(`restaurant-${updatedTransaction.restaurantId}`).emit(
          "aba-payment-completed",
          {
            type: "ABA_PAYMENT_COMPLETED",
            transactionId,
            amount: updatedTransaction.amount,
            currency: updatedTransaction.currency,
            restaurantId: updatedTransaction.restaurantId,
            approvalCode: approvalCode,
            paidAt: updatedTransaction.paidAt,
            paymentMethod: "ABA_PAYWAY",
            description: updatedTransaction.description,
            timestamp: new Date().toISOString(),
            // Add data for cashier dashboard
            cashierPayment: true,
            orderId: `CASHIER-${transactionId}`,
            customerInfo: JSON.parse(updatedTransaction.customerInfo || "{}"),
          }
        );
      }
    } else {
      console.log(`❌ Payment failed for transaction ${transactionId}`);
    }

    res.json({
      success: true,
      message: "Callback processed successfully",
    });
  } catch (error) {
    console.error("❌ Error processing callback:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
});

/**
 * Check transaction status with enhanced detection
 * GET /api/aba-qr/status/:transactionId
 */
router.get("/status/:transactionId", async (req, res) => {
  try {
    const { transactionId } = req.params;

    console.log(`🔍 Checking status for transaction: ${transactionId}`);

    // Get transaction from database
    const transaction = await prisma.abaTransaction.findUnique({
      where: { transactionId: transactionId },
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Always check with ABA PayWay for the most current status
    // This ensures we detect QR scans and payments immediately
    let abaStatus = null;
    let shouldUpdateDatabase = false;

    console.log(`📊 Current DB status: ${transaction.status}`);

    const restaurantForSvc = await prisma.restaurant.findUnique({
      where: { id: transaction.restaurantId },
      select: { abaMerchantId: true, abaApiKey: true },
    });
    const { ABAQRService } = await import("../services/abaQRService.js");
    const svc = new ABAQRService(restaurantForSvc);
    const statusResult = await svc.getDetailedTransactionStatus(transactionId);

    if (statusResult.success) {
      abaStatus = statusResult.data;
      console.log(`📊 PayWay status: ${abaStatus.paymentStatus}`);

      // Check if status has changed from what we have in database
      const dbStatusMap = {
        PENDING: "PENDING",
        COMPLETED: "APPROVED",
        FAILED: "DECLINED",
        CANCELLED: "CANCELLED",
      };

      const currentPayWayStatus = abaStatus.paymentStatus;
      const expectedDbStatus = Object.keys(dbStatusMap).find(
        (key) => dbStatusMap[key] === currentPayWayStatus
      );

      if (expectedDbStatus && transaction.status !== expectedDbStatus) {
        shouldUpdateDatabase = true;
        console.log(
          `🔄 Status changed: ${transaction.status} → ${expectedDbStatus}`
        );
      }
    } else {
      console.error(`❌ Failed to get PayWay status:`, statusResult.error);
    }

    // Update database if status has changed
    let updatedTransaction = transaction;
    if (shouldUpdateDatabase && abaStatus) {
      try {
        const newStatus = abaStatus.isPaid
          ? "COMPLETED"
          : abaStatus.isDeclined
          ? "FAILED"
          : abaStatus.isCancelled
          ? "CANCELLED"
          : "PENDING";

        updatedTransaction = await prisma.abaTransaction.update({
          where: { transactionId: transactionId },
          data: {
            status: newStatus,
            approvalCode: abaStatus.approvalCode,
            paidAt: abaStatus.isPaid ? new Date() : null,
            callbackData: JSON.stringify({
              source: "status_check",
              payway_status: abaStatus.paymentStatus,
              checked_at: new Date().toISOString(),
              statusChangeDetected: true,
              previousStatus: transaction.status,
              newStatus: newStatus,
            }),
          },
        });

        console.log(`✅ Database updated with new status: ${newStatus}`);

        // If payment is completed via status check, handle order or cashier payment
        if (abaStatus.isPaid && newStatus === "COMPLETED") {
          try {
            const customerInfo = JSON.parse(
              updatedTransaction.customerInfo || "{}"
            );
            const qrData = JSON.parse(updatedTransaction.qrData || "{}");

            // Check if this is a customer order payment
            const orderIdFromDescription =
              updatedTransaction.description?.match(/Order #(.+)/)?.[1];

            if (orderIdFromDescription) {
              // This is a customer order payment - update the order
              const order = await prisma.order.findUnique({
                where: { id: orderIdFromDescription },
              });

              if (order && order.paymentStatus !== "paid") {
                await prisma.order.update({
                  where: { id: orderIdFromDescription },
                  data: {
                    status: "CONFIRMED", // Update order status to confirmed when payment is completed
                    paymentStatus: "paid",
                    paymentMethod: "aba_payway",
                    transactionId: transactionId,
                    paidAt: new Date(),
                  },
                });

                // Create payment transaction record for the order
                const existingPayment =
                  await prisma.paymentTransaction.findUnique({
                    where: { id: transactionId },
                  });

                if (!existingPayment) {
                  await prisma.paymentTransaction.create({
                    data: {
                      id: transactionId,
                      orderId: orderIdFromDescription,
                      restaurantId: updatedTransaction.restaurantId,
                      amount: updatedTransaction.amount,
                      currency: updatedTransaction.currency,
                      paymentMethod: "ABA_PAYWAY",
                      status: "COMPLETED",
                      paidAt: new Date(),
                      callbackData: JSON.stringify({
                        abaTransactionId: transactionId,
                        approvalCode: abaStatus.approvalCode,
                        customerInfo: customerInfo,
                        qrData: qrData,
                        paymentType: "customer_order",
                        completedAt: new Date().toISOString(),
                        detectedVia: "status_check",
                        paymentStatus: abaStatus.paymentStatus,
                      }),
                    },
                  });
                }

                console.log(
                  `✅ Order ${orderIdFromDescription} payment updated via status check`
                );
              }
            } else {
              // This is a cashier QR payment - create payment record
              const existingPayment =
                await prisma.paymentTransaction.findUnique({
                  where: { id: transactionId },
                });

              if (!existingPayment) {
                const paymentRecord = await prisma.paymentTransaction.create({
                  data: {
                    id: transactionId,
                    orderId: `CASHIER-${transactionId}`,
                    restaurantId: updatedTransaction.restaurantId,
                    amount: updatedTransaction.amount,
                    currency: updatedTransaction.currency,
                    paymentMethod: "ABA_PAYWAY",
                    status: "COMPLETED",
                    paidAt: new Date(),
                    callbackData: JSON.stringify({
                      abaTransactionId: transactionId,
                      approvalCode: abaStatus.approvalCode,
                      customerInfo: customerInfo,
                      qrData: qrData,
                      paymentType: "cashier_qr",
                      completedAt: new Date().toISOString(),
                      detectedVia: "status_check",
                      paymentStatus: abaStatus.paymentStatus,
                    }),
                  },
                });

                console.log(`💾 Payment record created via status check:`, {
                  paymentId: paymentRecord.id,
                  orderId: paymentRecord.orderId,
                  amount: paymentRecord.amount,
                });
              }
            }
          } catch (paymentRecordError) {
            console.error(
              `❌ Failed to create payment record via status check:`,
              paymentRecordError
            );
          }
        }
      } catch (updateError) {
        console.error(`❌ Failed to update database:`, updateError);
      }
    }

    // Prepare enhanced response
    const responseData = {
      transactionId: updatedTransaction.transactionId,
      status: updatedTransaction.status,
      amount: updatedTransaction.amount,
      currency: updatedTransaction.currency,
      restaurantId: updatedTransaction.restaurantId,
      description: updatedTransaction.description,
      customerInfo: JSON.parse(updatedTransaction.customerInfo || "{}"),
      createdAt: updatedTransaction.createdAt,
      paidAt: updatedTransaction.paidAt,
      expiresAt: updatedTransaction.expiresAt,

      // Enhanced status information from PayWay
      payway: abaStatus
        ? {
            paymentStatus: abaStatus.paymentStatus,
            statusMessage: abaStatus.statusMessage,
            isPaid: abaStatus.isPaid,
            isPending: abaStatus.isPending,
            isCompleted: abaStatus.isCompleted,
            isFinal: abaStatus.isFinal,
            canRetry: abaStatus.canRetry,
            requiresAction: abaStatus.requiresAction,
            timeRemaining: abaStatus.timeRemaining,
            nextCheckRecommended: abaStatus.nextCheckRecommended,
            approvalCode: abaStatus.approvalCode,
            paymentAmount: abaStatus.paymentAmount,
            transactionDate: abaStatus.transactionDate,
          }
        : null,

      // Status detection flags
      qrScanned: abaStatus ? !abaStatus.isPending : false,
      paymentDetected: abaStatus ? abaStatus.isPaid : false,
      statusChanged: shouldUpdateDatabase,
    };

    res.json({
      success: true,
      data: responseData,
    });
  } catch (error) {
    console.error("❌ Error checking transaction status:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
});

/**
 * Enhanced QR scan detection endpoint
 * GET /api/aba-qr/scan-status/:transactionId
 * This endpoint provides real-time detection of QR code scans and payment progress
 */
router.get("/scan-status/:transactionId", async (req, res) => {
  try {
    const { transactionId } = req.params;

    console.log(`🔍 Checking QR scan status for: ${transactionId}`);

    // Get transaction from database
    const transaction = await prisma.abaTransaction.findUnique({
      where: { transactionId: transactionId },
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Check current status with PayWay using restaurant credentials
    const restaurantForSvc = await prisma.restaurant.findUnique({
      where: { id: transaction.restaurantId },
      select: { abaMerchantId: true, abaApiKey: true },
    });
    const { ABAQRService } = await import("../services/abaQRService.js");
    const svc = new ABAQRService(restaurantForSvc);
    const statusResult = await svc.getDetailedTransactionStatus(transactionId);

    if (!statusResult.success) {
      return res.status(500).json({
        success: false,
        message: "Failed to check payment status",
        error: statusResult.error,
      });
    }

    const abaStatus = statusResult.data;

    // Determine scan and payment detection
    const scanDetection = {
      qrGenerated: true, // If we have a transaction, QR was generated
      qrScanned: !abaStatus.isPending, // If not pending, likely scanned
      paymentInitiated: abaStatus.paymentStatus !== "PENDING",
      paymentCompleted: abaStatus.isPaid,
      paymentFailed: abaStatus.isDeclined,
      paymentCancelled: abaStatus.isCancelled,

      // Timing information
      timeElapsed: Math.floor(
        (new Date() - new Date(transaction.createdAt)) / 1000
      ),
      timeRemaining: abaStatus.timeRemaining,

      // Status progression
      currentStage: abaStatus.isPaid
        ? "completed"
        : abaStatus.isDeclined
        ? "failed"
        : abaStatus.isCancelled
        ? "cancelled"
        : !abaStatus.isPending
        ? "processing"
        : "waiting_for_scan",

      // Next action recommendations
      nextCheck: abaStatus.nextCheckRecommended,
      shouldContinuePolling: abaStatus.isPending && abaStatus.timeRemaining > 0,

      // Detailed status
      statusMessage: abaStatus.statusMessage,
      paymentStatus: abaStatus.paymentStatus,
      approvalCode: abaStatus.approvalCode,
    };

    res.json({
      success: true,
      data: {
        transactionId: transactionId,
        scanDetection: scanDetection,
        transaction: {
          amount: transaction.amount,
          currency: transaction.currency,
          description: transaction.description,
          createdAt: transaction.createdAt,
          expiresAt: transaction.expiresAt,
        },
      },
    });
  } catch (error) {
    console.error("❌ Error checking QR scan status:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
});

/**
 * Get transaction history for restaurant
 * GET /api/aba-qr/transactions/:restaurantId
 */
router.get("/transactions/:restaurantId", async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    const transactions = await prisma.abaTransaction.findMany({
      where: { restaurantId: restaurantId },
      orderBy: { createdAt: "desc" },
      take: parseInt(limit),
      skip: parseInt(offset),
    });

    const formattedTransactions = transactions.map((tx) => ({
      transactionId: tx.transactionId,
      amount: tx.amount,
      currency: tx.currency,
      status: tx.status,
      description: tx.description,
      customerInfo: JSON.parse(tx.customerInfo || "{}"),
      createdAt: tx.createdAt,
      paidAt: tx.paidAt,
    }));

    res.json({
      success: true,
      data: formattedTransactions,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: formattedTransactions.length,
      },
    });
  } catch (error) {
    console.error("❌ Error fetching transactions:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
});

/**
 * Verify payment status for manual recheck (for cashier dashboard)
 * POST /api/aba-qr/verify-payment
 */
router.post("/verify-payment", async (req, res) => {
  try {
    const { transactionId } = req.body;

    if (!transactionId) {
      return res.status(400).json({
        success: false,
        message: "Transaction ID is required",
      });
    }

    console.log(
      `🔍 Manual payment verification requested for: ${transactionId}`
    );

    // Verify payment status using ABA PayWay API with restaurant credentials
    const transaction = await prisma.abaTransaction.findUnique({
      where: { transactionId },
      select: { restaurantId: true },
    });
    if (!transaction) {
      return res
        .status(404)
        .json({ success: false, message: "Transaction not found" });
    }
    const restaurantForSvc = await prisma.restaurant.findUnique({
      where: { id: transaction.restaurantId },
      select: { abaMerchantId: true, abaApiKey: true },
    });
    const { ABAQRService } = await import("../services/abaQRService.js");
    const svc = new ABAQRService(restaurantForSvc);
    const verificationResult = await svc.verifyPaymentStatus(transactionId);

    if (!verificationResult.success) {
      return res.status(400).json({
        success: false,
        message: "Payment verification failed",
        error: verificationResult.error,
      });
    }

    const verificationData = verificationResult.data;

    // Check if this payment exists in our database
    const abaTransaction = await prisma.abaTransaction.findUnique({
      where: { transactionId: transactionId },
    });

    if (!abaTransaction) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found in database",
      });
    }

    // Update database if payment status has changed
    if (verificationData.isPaid && abaTransaction.status !== "COMPLETED") {
      await prisma.abaTransaction.update({
        where: { transactionId: transactionId },
        data: {
          status: "COMPLETED",
          approvalCode: verificationData.approvalCode,
          paidAt: new Date(),
          callbackData: JSON.stringify({
            source: "manual_verification",
            verificationTime: verificationData.verificationTime,
            paymentStatus: verificationData.paymentStatus,
            verifiedBy: "cashier_dashboard",
          }),
        },
      });

      console.log(
        `✅ Transaction ${transactionId} updated after manual verification`
      );
    }

    res.json({
      success: true,
      data: {
        ...verificationData,
        databaseStatus: abaTransaction.status,
        lastUpdated: abaTransaction.updatedAt,
      },
    });
  } catch (error) {
    console.error("❌ Error verifying payment:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
});

/**
 * Get transaction details from PayWay
 * GET /api/aba-qr/transaction-details/:transactionId
 */
router.get("/transaction-details/:transactionId", async (req, res) => {
  try {
    const { transactionId } = req.params;

    console.log(`🔍 Getting transaction details for: ${transactionId}`);

    // Get transaction details from PayWay using restaurant credentials
    const trx = await prisma.abaTransaction.findUnique({
      where: { transactionId },
      select: { restaurantId: true },
    });
    if (!trx) {
      return res
        .status(404)
        .json({ success: false, message: "Transaction not found" });
    }
    const restaurantForSvc = await prisma.restaurant.findUnique({
      where: { id: trx.restaurantId },
      select: { abaMerchantId: true, abaApiKey: true },
    });
    const { ABAQRService } = await import("../services/abaQRService.js");
    const svc = new ABAQRService(restaurantForSvc);
    const transactionDetails = await svc.getTransactionDetails(transactionId);

    if (!transactionDetails.success) {
      return res.status(400).json({
        success: false,
        message:
          transactionDetails.message || "Failed to get transaction details",
      });
    }

    console.log(
      `✅ Transaction details retrieved successfully for: ${transactionId}`
    );

    res.json({
      success: true,
      message: "Transaction details retrieved successfully",
      data: transactionDetails.data,
    });
  } catch (error) {
    console.error("❌ Error getting transaction details:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
});

export default router;
