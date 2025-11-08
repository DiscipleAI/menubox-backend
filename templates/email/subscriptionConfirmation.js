export const subscriptionConfirmationTemplate = ({
  customerName,
  planName,
  amount,
  currency,
  interval,
  nextBillingDate,
  invoiceUrl,
  invoicePdf,
}) => {
  const formattedAmount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amount);

  const formattedDate = new Date(nextBillingDate).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to MenuBox!</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background-color: #f5f5f5;
      color: #333;
    }
    .email-container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
    }
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 40px 20px;
      text-align: center;
      color: #ffffff;
    }
    .header h1 {
      margin: 0;
      font-size: 32px;
      font-weight: 700;
    }
    .header p {
      margin: 10px 0 0 0;
      font-size: 18px;
      opacity: 0.95;
    }
    .content {
      padding: 40px 30px;
    }
    .greeting {
      font-size: 20px;
      font-weight: 600;
      margin-bottom: 20px;
      color: #1a1a1a;
    }
    .message {
      font-size: 16px;
      line-height: 1.6;
      color: #555;
      margin-bottom: 30px;
    }
    .plan-details {
      background-color: #f8f9fa;
      border-left: 4px solid #667eea;
      padding: 20px;
      margin: 30px 0;
      border-radius: 4px;
    }
    .plan-details h3 {
      margin: 0 0 15px 0;
      font-size: 18px;
      color: #1a1a1a;
    }
    .detail-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      font-size: 15px;
    }
    .detail-label {
      color: #666;
      font-weight: 500;
    }
    .detail-value {
      color: #1a1a1a;
      font-weight: 600;
    }
    .cta-button {
      display: inline-block;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: #ffffff !important;
      text-decoration: none;
      padding: 14px 32px;
      border-radius: 6px;
      font-weight: 600;
      font-size: 16px;
      margin: 10px 10px 10px 0;
      transition: transform 0.2s;
    }
    .cta-button:hover {
      transform: translateY(-2px);
    }
    .secondary-button {
      display: inline-block;
      background-color: #ffffff;
      color: #667eea !important;
      text-decoration: none;
      padding: 14px 32px;
      border-radius: 6px;
      font-weight: 600;
      font-size: 16px;
      border: 2px solid #667eea;
      margin: 10px 10px 10px 0;
      transition: all 0.2s;
    }
    .secondary-button:hover {
      background-color: #f8f9fa;
    }
    .features {
      margin: 30px 0;
    }
    .features h3 {
      font-size: 18px;
      margin-bottom: 15px;
      color: #1a1a1a;
    }
    .feature-item {
      display: flex;
      align-items: flex-start;
      margin-bottom: 12px;
    }
    .feature-icon {
      color: #667eea;
      font-size: 20px;
      margin-right: 12px;
      flex-shrink: 0;
    }
    .feature-text {
      font-size: 15px;
      color: #555;
      line-height: 1.5;
    }
    .footer {
      background-color: #f8f9fa;
      padding: 30px;
      text-align: center;
      border-top: 1px solid #e0e0e0;
    }
    .footer p {
      margin: 5px 0;
      font-size: 14px;
      color: #666;
    }
    .footer a {
      color: #667eea;
      text-decoration: none;
    }
    .divider {
      height: 1px;
      background-color: #e0e0e0;
      margin: 30px 0;
    }
    @media only screen and (max-width: 600px) {
      .content {
        padding: 30px 20px;
      }
      .cta-button, .secondary-button {
        display: block;
        margin: 10px 0;
        text-align: center;
      }
    }
  </style>
</head>
<body>
  <div class="email-container">
    <!-- Header -->
    <div class="header">
      <h1>🎉 Welcome to MenuBox!</h1>
      <p>Your subscription is now active</p>
    </div>

    <!-- Content -->
    <div class="content">
      <div class="greeting">
        Hello ${customerName || "there"}! 👋
      </div>

      <div class="message">
        Thank you for subscribing to <strong>MenuBox</strong>! We're thrilled to have you on board and can't wait to help you transform your restaurant's digital presence.
      </div>

      <div class="message">
        Your payment has been successfully processed, and your subscription is now active. You now have full access to all MenuBox features to streamline your restaurant operations and delight your customers.
      </div>

      <!-- Plan Details -->
      <div class="plan-details">
        <h3>📋 Your Subscription Details</h3>
        <div class="detail-row">
          <span class="detail-label">Plan:</span>
          <span class="detail-value">${planName}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Amount:</span>
          <span class="detail-value">${formattedAmount}/${interval}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Next Billing Date:</span>
          <span class="detail-value">${formattedDate}</span>
        </div>
      </div>

      <!-- CTA Buttons -->
      <div style="margin: 30px 0;">
        ${
          invoiceUrl
            ? `<a href="${invoiceUrl}" class="cta-button">View Invoice</a>`
            : ""
        }
        ${
          invoicePdf
            ? `<a href="${invoicePdf}" class="secondary-button">Download PDF</a>`
            : ""
        }
      </div>

      <div class="divider"></div>

      <!-- Features -->
      <div class="features">
        <h3>✨ What you can do with MenuBox:</h3>
        
        <div class="feature-item">
          <span class="feature-icon">🍽️</span>
          <span class="feature-text"><strong>Digital Menu Management:</strong> Create and update your menu in real-time with beautiful photos and descriptions</span>
        </div>
        
        <div class="feature-item">
          <span class="feature-icon">📱</span>
          <span class="feature-text"><strong>QR Code Ordering:</strong> Let customers scan, browse, and order directly from their phones</span>
        </div>
        
        <div class="feature-item">
          <span class="feature-icon">📊</span>
          <span class="feature-text"><strong>Real-time Analytics:</strong> Track sales, popular items, and customer trends</span>
        </div>
        
        <div class="feature-item">
          <span class="feature-icon">🔔</span>
          <span class="feature-text"><strong>Live Order Updates:</strong> Kitchen staff get instant notifications for new orders</span>
        </div>
        
        <div class="feature-item">
          <span class="feature-icon">💳</span>
          <span class="feature-text"><strong>Payment Integration:</strong> Accept payments seamlessly with integrated payment gateways</span>
        </div>
        
        <div class="feature-item">
          <span class="feature-icon">🎨</span>
          <span class="feature-text"><strong>Customizable Branding:</strong> Make it yours with your logo, colors, and style</span>
        </div>
      </div>

      <div class="divider"></div>

      <div class="message">
        <strong>Need help getting started?</strong><br>
        Our support team is here to help you every step of the way. Whether you need help setting up your menu, customizing your brand, or understanding features, we've got you covered.
      </div>

      <div class="message">
        Thank you for choosing MenuBox. Here's to your restaurant's success! 
      </div>

      <div class="message" style="margin-top: 30px;">
        Best regards,<br>
        <strong>The MenuBox Team</strong>
      </div>
    </div>

    <!-- Footer -->
    <div class="footer">
      <p><strong>MenuBox</strong></p>
      <p>Modern Restaurant Management Made Simple</p>
      <p style="margin-top: 15px;">
        Questions? Contact us at <a href="mailto:support@menubox.com">support@menubox.com</a>
      </p>
      <p style="margin-top: 15px; font-size: 12px; color: #999;">
        You're receiving this email because you subscribed to MenuBox.<br>
        To manage your subscription, visit your <a href="${
          invoiceUrl ? invoiceUrl.split("/invoices/")[0] : "#"
        }">billing portal</a>.
      </p>
    </div>
  </div>
</body>
</html>
  `;
};
