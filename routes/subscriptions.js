import express from "express";
import { body, validationResult } from "express-validator";
import { asyncHandler } from "../middleware/errorHandler.js";
import { authMiddleware } from "../middleware/auth.js";
import { StripeService } from "../services/stripeService.js";
import stripe from "../config/stripe.js";
import prisma from "../lib/prisma.js";

const router = express.Router();

// Webhook endpoint (no auth needed)
// Note: Raw body parsing is handled in server.js for this specific route
router.post(
  "/webhook",
  asyncHandler(async (req, res) => {
    console.log("🔗 Webhook endpoint hit");
    console.log("📋 Headers:", req.headers);
    console.log("📦 Body type:", typeof req.body);
    console.log("📏 Body length:", req.body ? req.body.length : "undefined");

    const sig = req.headers["stripe-signature"];
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

    console.log("🔑 Webhook secret configured:", !!endpointSecret);
    console.log("✍️ Signature present:", !!sig);

    if (!endpointSecret) {
      console.error("❌ Stripe webhook secret not configured");
      return res.status(400).send("Webhook secret not configured");
    }

    if (!sig) {
      console.error("❌ No Stripe signature found in headers");
      return res.status(400).send("No Stripe signature found");
    }

    let event;

    try {
      console.log("🔍 Attempting to construct webhook event...");
      event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
      console.log("✅ Webhook event constructed successfully");
    } catch (err) {
      console.error("❌ Webhook signature verification failed:", err.message);
      console.error("🔍 Error details:", err);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
      console.log(`🎯 Received Stripe webhook: ${event.type}`);
      console.log(`📊 Event data:`, JSON.stringify(event.data.object, null, 2));

      // Handle the event
      switch (event.type) {
        case "customer.subscription.created":
          console.log("🆕 Processing subscription created event");
          const createdSubscription =
            await StripeService.handleSubscriptionCreated(event.data.object);
          console.log(
            "✅ Subscription created successfully:",
            createdSubscription.id
          );
          break;
        case "customer.subscription.updated":
          console.log("🔄 Processing subscription updated event");
          await StripeService.handleSubscriptionUpdated(event.data.object);
          break;
        case "customer.subscription.deleted":
          console.log("❌ Processing subscription deleted event");
          await StripeService.handleSubscriptionDeleted(event.data.object);
          break;
        case "invoice.created":
          console.log("📄 Processing invoice created event");
          await StripeService.handleInvoiceCreated(event.data.object);
          break;
        case "invoice.payment_succeeded":
          console.log("💰 Processing invoice payment succeeded event");
          await StripeService.handleInvoicePaymentSucceeded(event.data.object);
          break;
        default:
          console.log(`⚠️ Unhandled event type ${event.type}`);
      }

      console.log(`✅ Webhook processed successfully for event: ${event.type}`);
      res.json({ received: true });
    } catch (error) {
      console.error("❌ Error handling webhook:", error);
      console.error("📋 Error details:", error.message);
      console.error("🔍 Stack trace:", error.stack);
      res.status(500).json({ error: "Webhook handler failed" });
    }
  })
);

// Test endpoint to manually check subscription creation (development only)
router.post(
  "/test-subscription-creation",
  asyncHandler(async (req, res) => {
    if (process.env.NODE_ENV === "production") {
      return res.status(404).json({ error: "Not found" });
    }

    try {
      const { subscriptionId } = req.body;

      if (!subscriptionId) {
        return res.status(400).json({ error: "subscriptionId required" });
      }

      console.log("🧪 Testing subscription creation for:", subscriptionId);

      // Retrieve the subscription from Stripe
      const stripeSubscription = await stripe.subscriptions.retrieve(
        subscriptionId
      );

      // Process it as if it came from a webhook
      const result = await StripeService.handleSubscriptionCreated(
        stripeSubscription
      );

      res.json({
        success: true,
        message: "Subscription processed successfully",
        data: result,
      });
    } catch (error) {
      console.error("Test subscription creation error:", error);
      res.status(500).json({
        error: "Failed to process subscription",
        details: error.message,
      });
    }
  })
);

// Test endpoint to sync subscription status from Stripe (development only)
router.post(
  "/sync-subscription-status",
  asyncHandler(async (req, res) => {
    if (process.env.NODE_ENV === "production") {
      return res.status(404).json({ error: "Not found" });
    }

    try {
      const { restaurantId } = req.body;

      if (!restaurantId) {
        return res.status(400).json({ error: "restaurantId required" });
      }

      console.log(
        "🔄 Syncing subscription status for restaurant:",
        restaurantId
      );

      // Use the new sync method
      const updatedSubscription =
        await StripeService.syncSubscriptionFromStripe(restaurantId);

      if (!updatedSubscription) {
        return res.status(404).json({ error: "No subscription found" });
      }

      res.json({
        success: true,
        message: "Subscription status synced successfully",
        data: updatedSubscription,
      });
    } catch (error) {
      console.error("Sync subscription status error:", error);
      res.status(500).json({
        error: "Failed to sync subscription status",
        details: error.message,
      });
    }
  })
);

// Apply auth middleware to all other routes
router.use(authMiddleware);

// Get user's subscription status
router.get(
  "/status",
  asyncHandler(async (req, res) => {
    try {
      const subscriptionStatus = await StripeService.getSubscriptionStatus(
        req.user.restaurantId
      );

      res.json({
        success: true,
        data: subscriptionStatus,
      });
    } catch (error) {
      console.error("Subscription status error:", error);
      throw error;
    }
  })
);

// Refresh subscription status from Stripe
router.post(
  "/refresh-status",
  asyncHandler(async (req, res) => {
    try {
      console.log(
        "🔄 Refreshing subscription status for restaurant:",
        req.user.restaurantId
      );

      // Sync from Stripe first
      await StripeService.syncSubscriptionFromStripe(req.user.restaurantId);

      // Get the updated status
      const subscriptionStatus = await StripeService.getSubscriptionStatus(
        req.user.restaurantId
      );

      res.json({
        success: true,
        message: "Subscription status refreshed successfully",
        data: subscriptionStatus,
      });
    } catch (error) {
      console.error("Refresh subscription status error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to refresh subscription status",
        details: error.message,
      });
    }
  })
);

// Create checkout session for subscription
router.post(
  "/create-checkout",
  [
    body("priceId").trim().isLength({ min: 1 }),
    body("successUrl").custom((value) => {
      try {
        const url = new URL(value);
        if (!["http:", "https:"].includes(url.protocol)) {
          throw new Error("Invalid protocol");
        }
        return true;
      } catch (error) {
        throw new Error("Invalid URL format");
      }
    }),
    body("cancelUrl").custom((value) => {
      try {
        const url = new URL(value);
        if (!["http:", "https:"].includes(url.protocol)) {
          throw new Error("Invalid protocol");
        }
        return true;
      } catch (error) {
        throw new Error("Invalid URL format");
      }
    }),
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

    const { priceId, successUrl, cancelUrl } = req.body;

    try {
      const session = await StripeService.createCheckoutSession(
        req.user,
        priceId,
        successUrl,
        cancelUrl
      );

      res.json({
        success: true,
        data: {
          sessionId: session.id,
          url: session.url,
        },
      });
    } catch (error) {
      console.error("Create checkout error:", error);
      throw error;
    }
  })
);

// Create customer portal session
router.post(
  "/create-portal",
  [
    body("returnUrl").custom((value) => {
      try {
        const url = new URL(value);
        if (!["http:", "https:"].includes(url.protocol)) {
          throw new Error("Invalid protocol");
        }
        return true;
      } catch (error) {
        throw new Error("Invalid URL format");
      }
    }),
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

    const { returnUrl } = req.body;

    try {
      const session = await StripeService.createPortalSession(
        req.user,
        returnUrl
      );

      res.json({
        success: true,
        data: {
          sessionId: session.id,
          url: session.url,
        },
      });
    } catch (error) {
      console.error("Create portal error:", error);
      if (error.message === "No subscription found") {
        return res.status(404).json({
          success: false,
          message: "No subscription found",
        });
      }
      throw error;
    }
  })
);

// Get subscription history
router.get(
  "/history",
  asyncHandler(async (req, res) => {
    try {
      const subscription = await prisma.subscription.findUnique({
        where: {
          restaurantId: req.user.restaurantId,
        },
        include: {
          invoices: {
            orderBy: {
              createdAt: "desc",
            },
          },
        },
      });

      res.json({
        success: true,
        data: subscription ? [subscription] : [],
      });
    } catch (error) {
      console.error("Subscription history error:", error);
      throw error;
    }
  })
);

// Get payment methods
router.get(
  "/payment-methods",
  asyncHandler(async (req, res) => {
    try {
      const subscription = await prisma.subscription.findUnique({
        where: {
          restaurantId: req.user.restaurantId,
        },
      });

      if (!subscription) {
        return res.json({
          success: true,
          data: [],
        });
      }

      // Get payment methods from Stripe
      const paymentMethods = await stripe.paymentMethods.list({
        customer: subscription.stripeCustomerId,
        type: "card",
      });

      res.json({
        success: true,
        data: paymentMethods.data,
      });
    } catch (error) {
      console.error("Payment methods error:", error);
      throw error;
    }
  })
);

// Get invoices
router.get(
  "/invoices",
  asyncHandler(async (req, res) => {
    const { limit = 10 } = req.query;

    try {
      const subscription = await prisma.subscription.findUnique({
        where: {
          restaurantId: req.user.restaurantId,
        },
        include: {
          invoices: {
            orderBy: {
              createdAt: "desc",
            },
            take: parseInt(limit),
          },
        },
      });

      res.json({
        success: true,
        data: subscription?.invoices || [],
      });
    } catch (error) {
      console.error("Invoices error:", error);
      throw error;
    }
  })
);

// Cancel subscription
router.post(
  "/cancel",
  asyncHandler(async (req, res) => {
    try {
      await StripeService.cancelSubscription(req.user.restaurantId);

      res.json({
        success: true,
        message:
          "Subscription will be cancelled at the end of the current period",
      });
    } catch (error) {
      console.error("Cancel subscription error:", error);
      if (error.message === "No subscription found") {
        return res.status(404).json({
          success: false,
          message: "No active subscription found",
        });
      }
      throw error;
    }
  })
);

export default router;
