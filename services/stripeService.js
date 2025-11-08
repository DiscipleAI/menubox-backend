import stripe from "../config/stripe.js";
import prisma from "../lib/prisma.js";
import { EmailService } from "./emailService.js";

export class StripeService {
  // Create or retrieve Stripe customer
  static async createOrGetCustomer(user) {
    try {
      console.log("👤 Creating/getting customer for user:", {
        userId: user.userId || user.id,
        restaurantId: user.restaurantId,
        email: user.email,
      });

      // Use the correct user ID field
      const userId = user.userId || user.id;

      // Check if customer already exists in our database
      const existingSubscription = await prisma.subscription.findFirst({
        where: {
          restaurant: {
            users: {
              some: {
                id: userId,
              },
            },
          },
        },
      });

      if (existingSubscription) {
        console.log(
          "🔄 Found existing customer:",
          existingSubscription.stripeCustomerId
        );
        return await stripe.customers.retrieve(
          existingSubscription.stripeCustomerId
        );
      }

      console.log("🆕 Creating new Stripe customer");
      // Create new Stripe customer
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.name,
        metadata: {
          userId: userId,
          restaurantId: user.restaurantId,
        },
      });

      console.log("✅ Created Stripe customer:", customer.id);

      return customer;
    } catch (error) {
      console.error("Error creating/getting customer:", error);
      throw error;
    }
  }

  // Create checkout session for subscription
  static async createCheckoutSession(user, priceId, successUrl, cancelUrl) {
    try {
      console.log("🛒 Creating checkout session for user:", {
        userId: user.userId || user.id,
        restaurantId: user.restaurantId,
        email: user.email,
        name: user.name,
      });

      const customer = await this.createOrGetCustomer(user);

      const session = await stripe.checkout.sessions.create({
        customer: customer.id,
        payment_method_types: ["card"],
        line_items: [
          {
            price: priceId,
            quantity: 1,
          },
        ],
        mode: "subscription",
        success_url: successUrl,
        cancel_url: cancelUrl,
        allow_promotion_codes: true,
        metadata: {
          userId: user.userId || user.id,
          restaurantId: user.restaurantId,
        },
      });

      return session;
    } catch (error) {
      console.error("Error creating checkout session:", error);
      throw error;
    }
  }

  // Create customer portal session
  static async createPortalSession(user, returnUrl) {
    try {
      const subscription = await prisma.subscription.findFirst({
        where: {
          restaurant: {
            users: {
              some: {
                id: user.userId,
              },
            },
          },
        },
      });

      if (!subscription) {
        throw new Error("No subscription found");
      }

      const session = await stripe.billingPortal.sessions.create({
        customer: subscription.stripeCustomerId,
        return_url: returnUrl,
      });

      return session;
    } catch (error) {
      console.error("Error creating portal session:", error);
      throw error;
    }
  }

  // Handle successful subscription creation
  static async handleSubscriptionCreated(stripeSubscription) {
    try {
      console.log(
        "🔍 Retrieving customer for subscription:",
        stripeSubscription.customer
      );
      const customer = await stripe.customers.retrieve(
        stripeSubscription.customer
      );
      console.log("👤 Customer metadata:", customer.metadata);

      const restaurantId = customer.metadata.restaurantId;

      if (!restaurantId) {
        console.error("❌ Restaurant ID not found in customer metadata");
        console.error("📋 Available metadata:", customer.metadata);
        throw new Error("Restaurant ID not found in customer metadata");
      }

      console.log("🏪 Creating subscription for restaurant:", restaurantId);

      // Create subscription record in database
      const subscription = await prisma.subscription.create({
        data: {
          stripeCustomerId: stripeSubscription.customer,
          stripeSubscriptionId: stripeSubscription.id,
          stripePriceId: stripeSubscription.items.data[0].price.id,
          status: stripeSubscription.status.toUpperCase(),
          currentPeriodStart: new Date(
            stripeSubscription.current_period_start * 1000
          ),
          currentPeriodEnd: new Date(
            stripeSubscription.current_period_end * 1000
          ),
          cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
          amount: stripeSubscription.items.data[0].price.unit_amount / 100, // Convert cents to dollars
          currency: stripeSubscription.items.data[0].price.currency,
          interval: stripeSubscription.items.data[0].price.recurring.interval,
          intervalCount:
            stripeSubscription.items.data[0].price.recurring.interval_count,
          planName:
            stripeSubscription.items.data[0].price.nickname || "MenuBox Pro",
          restaurantId: restaurantId,
          trialStart: stripeSubscription.trial_start
            ? new Date(stripeSubscription.trial_start * 1000)
            : null,
          trialEnd: stripeSubscription.trial_end
            ? new Date(stripeSubscription.trial_end * 1000)
            : null,
        },
      });

      console.log("✅ Subscription created in database:", subscription.id);
      console.log("📊 Subscription details:", {
        restaurantId: subscription.restaurantId,
        status: subscription.status,
        amount: subscription.amount,
        stripeSubscriptionId: subscription.stripeSubscriptionId,
      });

      return subscription;
    } catch (error) {
      console.error("❌ Error handling subscription created:", error);
      console.error("📋 Error details:", error.message);
      console.error("🔍 Stack trace:", error.stack);
      throw error;
    }
  }

  // Ensure a local Subscription record exists for a given Stripe subscription
  static async ensureSubscriptionRecord(stripeSubOrId) {
    // Accept either a Stripe subscription object or an ID string
    const stripeSub =
      typeof stripeSubOrId === "string"
        ? await stripe.subscriptions.retrieve(stripeSubOrId)
        : stripeSubOrId;

    // Return if we already have it
    const existing = await prisma.subscription.findUnique({
      where: { stripeSubscriptionId: stripeSub.id },
    });
    if (existing) return existing;

    // Need to create it — fetch customer to get restaurantId
    const customer = await stripe.customers.retrieve(stripeSub.customer);
    const restaurantId = customer?.metadata?.restaurantId;
    if (!restaurantId) {
      throw new Error(
        "Restaurant ID not found in Stripe customer metadata when ensuring subscription record"
      );
    }

    // Build safe create data (guard null timestamps)
    // Note: currentPeriodStart and currentPeriodEnd are required in schema,
    // so we use current date as fallback if Stripe doesn't provide them
    const now = new Date();
    const createData = {
      stripeCustomerId: stripeSub.customer,
      stripeSubscriptionId: stripeSub.id,
      stripePriceId: stripeSub.items?.data?.[0]?.price?.id || null,
      status: (stripeSub.status || "incomplete").toUpperCase(),
      cancelAtPeriodEnd: !!stripeSub.cancel_at_period_end,
      amount:
        stripeSub.items?.data?.[0]?.price?.unit_amount != null
          ? stripeSub.items.data[0].price.unit_amount / 100
          : null,
      currency: stripeSub.items?.data?.[0]?.price?.currency || null,
      interval: stripeSub.items?.data?.[0]?.price?.recurring?.interval || null,
      intervalCount:
        stripeSub.items?.data?.[0]?.price?.recurring?.interval_count || null,
      planName: stripeSub.items?.data?.[0]?.price?.nickname || "MenuBox Pro",
      restaurantId,
      currentPeriodStart: stripeSub.current_period_start
        ? new Date(stripeSub.current_period_start * 1000)
        : now,
      currentPeriodEnd: stripeSub.current_period_end
        ? new Date(stripeSub.current_period_end * 1000)
        : now,
      trialStart: stripeSub.trial_start
        ? new Date(stripeSub.trial_start * 1000)
        : null,
      trialEnd: stripeSub.trial_end ? new Date(stripeSub.trial_end * 1000) : null,
    };

    return prisma.subscription.create({ data: createData });
  }

  // Handle subscription updates
  static async handleSubscriptionUpdated(stripeSubscription) {
    try {
      console.log("🔄 Updating subscription:", stripeSubscription.id);
      console.log("📊 Stripe subscription data:", {
        status: stripeSubscription.status,
        current_period_start: stripeSubscription.current_period_start,
        current_period_end: stripeSubscription.current_period_end,
        canceled_at: stripeSubscription.canceled_at,
      });

      // Ensure a record exists locally (handles out-of-order webhooks)
      await this.ensureSubscriptionRecord(stripeSubscription);

      // Build update data object, only including valid timestamps
      const updateData = {
        status: stripeSubscription.status.toUpperCase(),
        cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
      };

      // Only update dates if they are valid timestamps
      if (stripeSubscription.current_period_start) {
        updateData.currentPeriodStart = new Date(
          stripeSubscription.current_period_start * 1000
        );
      }

      if (stripeSubscription.current_period_end) {
        updateData.currentPeriodEnd = new Date(
          stripeSubscription.current_period_end * 1000
        );
      }

      if (stripeSubscription.canceled_at) {
        updateData.canceledAt = new Date(stripeSubscription.canceled_at * 1000);
      }

      console.log("📝 Update data:", updateData);

      const subscription = await prisma.subscription.update({
        where: {
          stripeSubscriptionId: stripeSubscription.id,
        },
        data: updateData,
      });

      console.log("✅ Subscription updated successfully");
      return subscription;
    } catch (error) {
      console.error("Error handling subscription updated:", error);
      throw error;
    }
  }

  // Handle subscription deletion
  static async handleSubscriptionDeleted(stripeSubscription) {
    try {
      const subscription = await prisma.subscription.update({
        where: {
          stripeSubscriptionId: stripeSubscription.id,
        },
        data: {
          status: "CANCELED",
          canceledAt: new Date(),
        },
      });

      return subscription;
    } catch (error) {
      console.error("Error handling subscription deleted:", error);
      throw error;
    }
  }

  // Manually sync subscription status from Stripe
  static async syncSubscriptionFromStripe(restaurantId) {
    try {
      console.log(
        "🔄 Syncing subscription status from Stripe for restaurant:",
        restaurantId
      );

      // Get the subscription from database
      const subscription = await prisma.subscription.findUnique({
        where: { restaurantId: restaurantId },
      });

      if (!subscription) {
        console.log("❌ No subscription found in database");
        return null;
      }

      console.log("📊 Current database status:", subscription.status);

      // Get the latest status from Stripe
      const stripeSubscription = await stripe.subscriptions.retrieve(
        subscription.stripeSubscriptionId
      );

      console.log("📊 Stripe subscription status:", stripeSubscription.status);

      // Update the subscription if status has changed
      if (stripeSubscription.status.toUpperCase() !== subscription.status) {
        console.log(
          "🔄 Updating subscription status from",
          subscription.status,
          "to",
          stripeSubscription.status.toUpperCase()
        );

        const updatedSubscription = await this.handleSubscriptionUpdated(
          stripeSubscription
        );
        console.log("✅ Subscription status updated successfully");
        return updatedSubscription;
      } else {
        console.log("✅ Subscription status is already up to date");
        return subscription;
      }
    } catch (error) {
      console.error("❌ Error syncing subscription from Stripe:", error);
      throw error;
    }
  }

  // Handle invoice created - Send email immediately when invoice is created
  static async handleInvoiceCreated(stripeInvoice) {
    try {
      console.log("📄 Processing invoice created:", stripeInvoice.id);

      // Ensure the related subscription exists locally (if this is a subscription invoice)
      if (stripeInvoice.subscription) {
        await this.ensureSubscriptionRecord(stripeInvoice.subscription);
      }

      // Send welcome email to customer
      try {
        // Get customer details from Stripe
        const customer = await stripe.customers.retrieve(
          stripeInvoice.customer
        );
        const customerEmail = customer.email;

        if (!customerEmail) {
          console.warn("⚠️ No customer email found, skipping welcome email");
          return;
        }

        console.log("📧 Preparing to send welcome email to:", customerEmail);

        // Get subscription details for email (if this is a subscription invoice)
        let subscription = null;
        if (stripeInvoice.subscription) {
          subscription = await prisma.subscription.findUnique({
            where: {
              stripeSubscriptionId: stripeInvoice.subscription,
            },
          });
        }

        // Send email (works for both subscription and one-time payments)
        const emailResult = await EmailService.sendSubscriptionConfirmation({
          to: customerEmail,
          customerName: customer.name || customer.email.split("@")[0],
          planName: subscription?.planName || "MenuBox Pro",
          amount: stripeInvoice.amount_due / 100,
          currency: stripeInvoice.currency,
          interval: subscription?.interval || "month",
          nextBillingDate: subscription?.currentPeriodEnd || new Date(stripeInvoice.period_end * 1000),
          invoiceUrl: stripeInvoice.hosted_invoice_url,
          invoicePdf: stripeInvoice.invoice_pdf,
        });

        if (emailResult.success) {
          console.log("✅ Welcome email sent successfully!");
        } else {
          console.warn("⚠️ Failed to send welcome email:", emailResult.error);
        }
      } catch (emailError) {
        // Log but don't throw - email sending shouldn't break webhook processing
        console.error("❌ Error sending welcome email:", emailError);
      }
    } catch (error) {
      console.error("Error handling invoice created:", error);
      // Don't throw - we don't want to fail the webhook
    }
  }

  // Handle invoice payment succeeded
  static async handleInvoicePaymentSucceeded(stripeInvoice) {
    try {
      console.log("💳 Processing invoice payment succeeded:", stripeInvoice.id);

      // Ensure the related subscription exists locally before attaching invoice
      if (stripeInvoice.subscription) {
        await this.ensureSubscriptionRecord(stripeInvoice.subscription);
      }

      // Create or update invoice record
      const invoice = await prisma.invoice.upsert({
        where: {
          stripeInvoiceId: stripeInvoice.id,
        },
        update: {
          status: "PAID",
          paid: true,
          paidAt: new Date(stripeInvoice.status_transitions.paid_at * 1000),
          paymentMethod:
            stripeInvoice.payment_intent?.payment_method_types?.[0] || "card",
        },
        create: {
          stripeInvoiceId: stripeInvoice.id,
          stripeCustomerId: stripeInvoice.customer,
          amount: stripeInvoice.amount_paid / 100,
          currency: stripeInvoice.currency,
          status: "PAID",
          subtotal: stripeInvoice.subtotal / 100,
          tax: stripeInvoice.tax ? stripeInvoice.tax / 100 : null,
          total: stripeInvoice.total / 100,
          paid: true,
          paidAt: new Date(stripeInvoice.status_transitions.paid_at * 1000),
          paymentMethod:
            stripeInvoice.payment_intent?.payment_method_types?.[0] || "card",
          periodStart: new Date(stripeInvoice.period_start * 1000),
          periodEnd: new Date(stripeInvoice.period_end * 1000),
          hostedInvoiceUrl: stripeInvoice.hosted_invoice_url,
          invoicePdf: stripeInvoice.invoice_pdf,
          subscription: stripeInvoice.subscription
            ? {
                connect: {
                  stripeSubscriptionId: stripeInvoice.subscription,
                },
              }
            : undefined,
        },
      });

      console.log("✅ Invoice record created/updated successfully");

      // Send confirmation email to customer
      try {
        // Get customer details from Stripe
        const customer = await stripe.customers.retrieve(
          stripeInvoice.customer
        );
        const customerEmail = customer.email;

        if (customerEmail) {
          console.log("📧 Preparing to send confirmation email to:", customerEmail);

          // Get subscription details for email
          let subscription = null;
          if (stripeInvoice.subscription) {
            subscription = await prisma.subscription.findUnique({
              where: {
                stripeSubscriptionId: stripeInvoice.subscription,
              },
            });
          }

          // Send email
          const emailResult = await EmailService.sendSubscriptionConfirmation({
            to: customerEmail,
            customerName: customer.name || customer.email.split("@")[0],
            planName: subscription?.planName || "MenuBox Pro",
            amount: stripeInvoice.amount_paid / 100,
            currency: stripeInvoice.currency,
            interval: subscription?.interval || "month",
            nextBillingDate:
              subscription?.currentPeriodEnd || new Date(stripeInvoice.period_end * 1000),
            invoiceUrl: stripeInvoice.hosted_invoice_url,
            invoicePdf: stripeInvoice.invoice_pdf,
          });

          if (emailResult.success) {
            console.log("✅ Confirmation email sent successfully");
          } else {
            console.warn("⚠️ Failed to send confirmation email:", emailResult.error);
          }
        } else {
          console.warn("⚠️ No customer email found, skipping confirmation email");
        }
      } catch (emailError) {
        // Log but don't throw - email sending shouldn't break webhook processing
        console.error("❌ Error sending confirmation email:", emailError);
      }

      return invoice;
    } catch (error) {
      console.error("Error handling invoice payment succeeded:", error);
      throw error;
    }
  }

  // Get subscription status for a restaurant
  static async getSubscriptionStatus(restaurantId) {
    try {
      const subscription = await prisma.subscription.findUnique({
        where: {
          restaurantId: restaurantId,
        },
        include: {
          invoices: {
            orderBy: {
              createdAt: "desc",
            },
            take: 5,
          },
        },
      });

      if (!subscription) {
        return {
          hasActiveSubscription: false,
          subscriptionStatus: "none",
          plan: null,
          currentPeriodEnd: null,
        };
      }

      // Check if subscription is active or if there are paid invoices (which means payment succeeded)
      const hasPaidInvoices =
        subscription.invoices &&
        subscription.invoices.some((invoice) => invoice.paid);
      const isActive =
        subscription.status === "ACTIVE" ||
        (subscription.status === "INCOMPLETE" && hasPaidInvoices);

      return {
        hasActiveSubscription: isActive,
        subscriptionStatus: subscription.status.toLowerCase(),
        plan: subscription.planName,
        currentPeriodEnd: subscription.currentPeriodEnd,
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
        amount: subscription.amount,
        currency: subscription.currency,
        interval: subscription.interval,
        stripeCustomerId: subscription.stripeCustomerId,
        invoices: subscription.invoices,
      };
    } catch (error) {
      console.error("Error getting subscription status:", error);
      throw error;
    }
  }

  // Cancel subscription
  static async cancelSubscription(restaurantId) {
    try {
      const subscription = await prisma.subscription.findUnique({
        where: {
          restaurantId: restaurantId,
        },
      });

      if (!subscription) {
        throw new Error("No subscription found");
      }

      // Cancel at period end in Stripe
      const stripeSubscription = await stripe.subscriptions.update(
        subscription.stripeSubscriptionId,
        {
          cancel_at_period_end: true,
        }
      );

      // Update local database
      const updatedSubscription = await prisma.subscription.update({
        where: {
          id: subscription.id,
        },
        data: {
          cancelAtPeriodEnd: true,
        },
      });

      return updatedSubscription;
    } catch (error) {
      console.error("Error canceling subscription:", error);
      throw error;
    }
  }
}
