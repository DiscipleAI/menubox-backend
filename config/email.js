import { Resend } from "resend";

let _resendClient = null;

// Create Resend client (lazy initialization)
const createResendClient = () => {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.warn("⚠️  RESEND_API_KEY not found in environment variables");
  }

  console.log("🔧 Creating Resend email client:", {
    hasApiKey: !!apiKey,
    fromEmail: process.env.EMAIL_FROM || "onboarding@resend.dev",
  });

  return new Resend(apiKey);
};

// Getter function that creates Resend client on first use
export const getResendClient = () => {
  if (!_resendClient) {
    _resendClient = createResendClient();
  }
  return _resendClient;
};

// Verify email configuration
export const verifyEmailConfig = async () => {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error("❌ RESEND_API_KEY is not configured");
      return false;
    }
    console.log("✅ Resend email client is ready to send messages");
    return true;
  } catch (error) {
    console.error("❌ Email configuration error:", error.message);
    return false;
  }
};
