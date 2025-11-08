import { getResendClient } from "../config/email.js";
import { subscriptionConfirmationTemplate } from "../templates/email/subscriptionConfirmation.js";

export class EmailService {
  /**
   * Send subscription confirmation email with invoice
   */
  static async sendSubscriptionConfirmation({
    to,
    customerName,
    planName,
    amount,
    currency,
    interval,
    nextBillingDate,
    invoiceUrl,
    invoicePdf,
  }) {
    try {
      console.log("📧 Sending subscription confirmation email to:", to);

      const htmlContent = subscriptionConfirmationTemplate({
        customerName,
        planName,
        amount,
        currency,
        interval,
        nextBillingDate,
        invoiceUrl,
        invoicePdf,
      });

      const fromEmail = process.env.EMAIL_FROM || "onboarding@resend.dev";
      const fromName = process.env.EMAIL_FROM_NAME || "MenuBox";

      const resend = getResendClient();
      const { data, error } = await resend.emails.send({
        from: `${fromName} <${fromEmail}>`,
        to: [to],
        subject: "🎉 Welcome to MenuBox - Your Subscription is Active!",
        html: htmlContent,
        // Plain text fallback
        text: `
Welcome to MenuBox!

Hello ${customerName || "there"}!

Thank you for subscribing to MenuBox! We're thrilled to have you on board.

Your Subscription Details:
- Plan: ${planName}
- Amount: ${amount} ${currency.toUpperCase()}/${interval}
- Next Billing Date: ${new Date(nextBillingDate).toLocaleDateString()}

${invoiceUrl ? `View your invoice: ${invoiceUrl}` : ""}
${invoicePdf ? `Download PDF: ${invoicePdf}` : ""}

What you can do with MenuBox:
- Digital Menu Management
- QR Code Ordering
- Real-time Analytics
- Live Order Updates
- Payment Integration
- Customizable Branding

Need help? Contact us at support@menubox.com

Best regards,
The MenuBox Team
        `,
      });

      if (error) {
        throw error;
      }

      console.log("✅ Email sent successfully:", data.id);
      return { success: true, messageId: data.id };
    } catch (error) {
      console.error("❌ Error sending subscription confirmation email:", error);
      // Don't throw - we don't want email failures to break webhook processing
      return { success: false, error: error.message };
    }
  }

  /**
   * Send generic email (for future use)
   */
  static async sendEmail({ to, subject, html, text }) {
    try {
      const fromEmail = process.env.EMAIL_FROM || "onboarding@resend.dev";
      const fromName = process.env.EMAIL_FROM_NAME || "MenuBox";

      const resend = getResendClient();
      const { data, error } = await resend.emails.send({
        from: `${fromName} <${fromEmail}>`,
        to: [to],
        subject,
        html,
        text,
      });

      if (error) {
        throw error;
      }

      console.log("✅ Email sent successfully:", data.id);
      return { success: true, messageId: data.id };
    } catch (error) {
      console.error("❌ Error sending email:", error);
      return { success: false, error: error.message };
    }
  }
}
