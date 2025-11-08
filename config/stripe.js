import Stripe from "stripe";

// Initialize Stripe with your secret key
// Environment variables should be loaded by server.js before this module is imported
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "", {
  apiVersion: "2023-10-16", // Use the latest API version
});

// Validate that Stripe is properly configured
if (!process.env.STRIPE_SECRET_KEY) {
  console.warn(
    "Warning: STRIPE_SECRET_KEY is not set. Stripe functionality will not work."
  );
}

export default stripe;
