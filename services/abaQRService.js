import crypto from "crypto";
import axios from "axios";

export class ABAQRService {
  constructor(restaurantCredentials = null) {
    // Use restaurant-specific credentials ONLY (no env fallback for merchant credentials)
    this.config = {
      merchantId: restaurantCredentials?.abaMerchantId || null,
      apiKey: restaurantCredentials?.abaApiKey || null,
      baseUrl:
        process.env.ABA_BASE_URL || "https://checkout-sandbox.payway.com.kh",
      callbackUrl:
        process.env.ABA_CALLBACK_URL ||
        "http://localhost:5000/api/aba-qr/callback",
    };

    // this.generateHash({
    //   req_time: 20250819231540, // YYYYMMDDHHmmss (UTC)
    //   merchant_id: "ec461448",
    //   tran_id: 20250819231540,
    //   amount: 1,
    //   currency: "USD",
    //   purchase_type: "purchase",
    //   payment_option: "abapay_khqr",
    //   callback_url: callbackUrlEncoded,
    //   return_deeplink: null,
    //   custom_fields: null,
    //   return_params: null,
    //   payout: null,
    // });
  }

  /**
   * Check if restaurant has valid ABA credentials configured
   */
  hasValidCredentials() {
    return !!(this.config.merchantId && this.config.apiKey);
  }

  /**
   * Generate HMAC SHA512 hash as required by ABA PayWay
   */
  generateHash(data) {
    // Fields to include in hash (in order as per documentation)
    const fields = [
      "req_time",
      "merchant_id",
      "tran_id",
      "amount",
      "items",
      "first_name",
      "last_name",
      "email",
      "phone",
      "purchase_type",
      "payment_option",
      "callback_url",
      "return_deeplink",
      "currency",
      "custom_fields",
      "return_params",
      "payout",
      "lifetime",
      "qr_image_template",
    ];

    // Concatenate values (empty string for null/undefined values)
    let concatenatedString = "";
    fields.forEach((field) => {
      const value = data[field];
      const stringValue =
        value !== null && value !== undefined ? String(value) : "";
      concatenatedString += stringValue;
    });

    console.log("🔐 Hash string:", concatenatedString);
    console.log(
      "🔐 Hash fields:",
      fields.map((field) => `${field}: "${data[field] || ""}"`).join(", ")
    );

    console.log(concatenatedString);

    // Generate HMAC SHA512 hash
    const hash = crypto
      .createHmac("sha512", this.config.apiKey)
      .update(concatenatedString)
      .digest("base64");

    return hash;
  }

  /**
   * Test connectivity to ABA PayWay
   */
  async testConnectivity() {
    try {
      const healthUrl = `${this.config.baseUrl}/`; // basic GET
      console.log(`🔍 Testing connectivity to: ${healthUrl}`);

      const response = await axios.get(healthUrl, {
        timeout: 8000,
        validateStatus: () => true, // Accept any status
      });

      console.log(`✅ Connectivity test - Status: ${response.status}`);
      return true;
    } catch (error) {
      console.log(`❌ Connectivity test failed:`, error.message);
      return false;
    }
  }

  /**
   * Generate QR code for payment
   */
  async generateQR(paymentData) {
    try {
      // Test connectivity first
      const isConnected = await this.testConnectivity();
      if (!isConnected) {
        console.log(
          `⚠️ Connectivity issues detected, but proceeding with QR generation...`
        );
      }
      const {
        amount,
        currency = "USD",
        transactionId,
        customerInfo = {},
        items = null,
        lifetime = 30, // 30 minutes default
      } = paymentData;

      // Prepare request data
      const callbackUrlEncoded = Buffer.from(this.config.callbackUrl).toString(
        "base64"
      );

      // Validate field lengths
      if (transactionId.length > 20) {
        throw new Error("Transaction ID too long (max 20 characters)");
      }
      if (callbackUrlEncoded.length > 255) {
        throw new Error("Callback URL too long when Base64 encoded");
      }

      // Sanitize payer fields to comply with ABA validation rules
      const sanitizeName = (v) => {
        const s = (v || "")
          .toString()
          .replace(/[^A-Za-z\s]/g, "")
          .trim();
        return s.slice(0, 100);
      };
      const sanitizeEmail = (v) => (v || "").toString().slice(0, 50);
      const sanitizePhone = (v) =>
        (v || "")
          .toString()
          .replace(/[^0-9+]/g, "")
          .slice(0, 20);

      const first_name = sanitizeName(customerInfo.firstName);
      const last_name = sanitizeName(customerInfo.lastName);
      const email = sanitizeEmail(customerInfo.email) || "";
      const phone = sanitizePhone(customerInfo.phone) || "";

      // Amount: keep numeric per docs, but ensure consistent precision for logging
      const amt = parseFloat(amount);

      const buildPayload = (minimal = false) => {
        const base = {
          req_time: new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14), // YYYYMMDDHHmmss (UTC)
          merchant_id: this.config.merchantId,
          tran_id: transactionId,
          first_name,
          last_name,
          email,
          phone,
          amount: amt,
          currency: currency.toUpperCase(),
          purchase_type: "purchase",
          payment_option: "abapay_khqr",
          callback_url: callbackUrlEncoded,
          return_deeplink: null,
          custom_fields: null,
          return_params: null,
          payout: null,
        };

        if (!minimal) {
          base.items = items
            ? Buffer.from(JSON.stringify(items)).toString("base64")
            : null;
          base.lifetime = lifetime;
          base.qr_image_template = "template3_color";
        }

        base.hash = this.generateHash(base);
        return base;
      };

      let requestData = buildPayload(false);

      console.log("🏦 Generating ABA QR code:", {
        transactionId,
        amount: amt,
        currency,
        merchantId: this.config.merchantId,
        callbackUrlDomain: this.config.callbackUrl,
      });

      console.log(
        "📤 Request data being sent to ABA:",
        JSON.stringify(requestData, null, 2)
      );

      // Make API request with retry logic
      let response;
      const maxRetries = 2;

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          console.log(
            `🔄 Attempt ${attempt}/${maxRetries} - Calling ABA API...`
          );

          response = await axios.post(
            `${this.config.baseUrl}/api/payment-gateway/v1/payments/generate-qr`,
            requestData,
            {
              headers: {
                "Content-Type": "application/json",
              },
              timeout: 60000, // Increased to 60 seconds
              validateStatus: function (status) {
                return status < 500; // Accept any status code less than 500
              },
            }
          );

          console.log(`✅ ABA API responded with status: ${response.status}`);
          break; // Success, exit retry loop
        } catch (error) {
          console.log(`❌ Attempt ${attempt} failed:`, error.message);

          if (attempt < maxRetries) {
            console.log(
              "🔁 Retrying with minimal payload (no items/template/lifetime)..."
            );
            requestData = buildPayload(true);
          } else {
            throw error; // Last attempt failed, throw the error
          }

          // Wait before retry
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      }

      const result = response.data;

      console.log(`📥 ABA API Response:`, JSON.stringify(result, null, 2));

      // Check if request was successful
      if (result.status && result.status.code === "0") {
        const qrString = result.qr_string || result.qrString;
        const qrImage = result.qr_image || result.qrImage;

        console.log(`🔍 QR String received:`, qrString);
        console.log(`🔍 QR String length:`, qrString ? qrString.length : 0);
        console.log(
          `🔍 QR String starts with:`,
          qrString ? qrString.substring(0, 50) + "..." : "null"
        );
        console.log(`🔍 QR Image received:`, qrImage ? "Yes" : "No");

        // Validate QR string
        if (!qrString) {
          throw new Error("No QR string received from ABA PayWay");
        }

        // Check if QR string might be Base64 encoded and decode if necessary
        let finalQrString = qrString;
        try {
          // Check if it looks like Base64 and try to decode
          if (qrString.match(/^[A-Za-z0-9+/]+=*$/)) {
            const decoded = Buffer.from(qrString, "base64").toString("utf-8");
            console.log(
              `🔍 Decoded QR String:`,
              decoded.substring(0, 100) + "..."
            );
            // Only use decoded if it looks like a valid QR format
            if (
              decoded.includes("khqr") ||
              decoded.includes("payway") ||
              decoded.includes("aba")
            ) {
              finalQrString = decoded;
              console.log(`✅ Using decoded QR string`);
            }
          }
        } catch (decodeError) {
          console.log(
            `⚠️ QR string decode failed, using original:`,
            decodeError.message
          );
        }

        return {
          success: true,
          data: {
            qrString: finalQrString,
            qrImage: qrImage,
            deepLink: result.abapay_deeplink,
            appStore: result.app_store,
            playStore: result.play_store,
            amount: result.amount,
            currency: result.currency,
            transactionId: result.status.tran_id,
            traceId: result.status.trace_id,
            expiresAt: new Date(
              Date.now() + lifetime * 60 * 1000
            ).toISOString(),
          },
        };
      } else {
        throw new Error(result.status?.message || "QR generation failed");
      }
    } catch (error) {
      console.error("❌ ABA QR generation error:", error);
      if (error.response?.data) {
        try {
          console.error(
            "❌ PayWay error body:",
            JSON.stringify(error.response.data)
          );
        } catch {}
      }
      return {
        success: false,
        error: error.message || "QR generation failed",
        details: error.response?.data || null,
      };
    }
  }

  /**
   * Verify callback from ABA PayWay
   */
  verifyCallback(callbackData) {
    try {
      console.log("🔍 Verifying ABA callback:", callbackData);

      const { tran_id, apv, status, merchant_ref_no } = callbackData;

      // Basic validation
      if (!tran_id || status === undefined) {
        throw new Error("Invalid callback data");
      }

      return {
        success: true,
        transactionId: tran_id,
        approvalCode: apv,
        status: status === "0" ? "SUCCESS" : "FAILED",
        merchantRefNo: merchant_ref_no,
        isPaid: status === "0",
      };
    } catch (error) {
      console.error("❌ Callback verification error:", error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Check transaction status using the official Check Transaction API
   * This API allows checking transaction status for transactions created within 7 days
   */
  async checkTransactionStatus(transactionId) {
    try {
      const requestData = {
        req_time: new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14),
        merchant_id: this.config.merchantId,
        tran_id: transactionId,
      };

      // Generate hash for check transaction (req_time + merchant_id + tran_id)
      const hashString =
        requestData.req_time + requestData.merchant_id + requestData.tran_id;
      requestData.hash = crypto
        .createHmac("sha512", this.config.apiKey)
        .update(hashString)
        .digest("base64");

      console.log(`🔍 Checking transaction status for: ${transactionId}`);

      const response = await axios.post(
        `${this.config.baseUrl}/api/payment-gateway/v1/payments/check-transaction-2`,
        requestData,
        {
          headers: {
            "Content-Type": "application/json",
          },
          timeout: 15000,
        }
      );

      console.log(`📊 Transaction status response:`, response.data);

      // Parse the response according to PayWay documentation
      if (
        response.data &&
        response.data.status &&
        response.data.status.code === "00"
      ) {
        const transactionData = response.data.data;

        return {
          success: true,
          data: {
            transactionId: transactionId,
            paymentStatus: transactionData.payment_status,
            paymentStatusCode: transactionData.payment_status_code,
            totalAmount: transactionData.total_amount,
            originalAmount: transactionData.original_amount,
            paymentAmount: transactionData.payment_amount,
            paymentCurrency: transactionData.payment_currency,
            approvalCode: transactionData.apv,
            transactionDate: transactionData.transaction_date,
            refundAmount: transactionData.refund_amount || 0,
            discountAmount: transactionData.discount_amount || 0,
            isPaid: transactionData.payment_status === "APPROVED",
            isPending: transactionData.payment_status === "PENDING",
            isDeclined: transactionData.payment_status === "DECLINED",
            isCancelled: transactionData.payment_status === "CANCELLED",
            isRefunded: transactionData.payment_status === "REFUNDED",
            isPreAuth: transactionData.payment_status === "PRE-AUTH",
          },
        };
      } else {
        return {
          success: false,
          error: response.data?.status?.message || "Unknown error from PayWay",
          code: response.data?.status?.code,
        };
      }
    } catch (error) {
      console.error("❌ Transaction status check error:", error);

      if (error.response) {
        console.error("❌ PayWay API Error Response:", error.response.data);
        return {
          success: false,
          error: error.response.data?.status?.message || "PayWay API error",
          code: error.response.data?.status?.code,
          httpStatus: error.response.status,
        };
      }

      return {
        success: false,
        error: error.message,
        type: "network_error",
      };
    }
  }

  /**
   * Enhanced transaction monitoring with real-time status detection
   * This method provides more detailed status information for better UX
   */
  async getDetailedTransactionStatus(transactionId) {
    try {
      const statusResult = await this.checkTransactionStatus(transactionId);

      if (!statusResult.success) {
        return statusResult;
      }

      const data = statusResult.data;

      // Enhanced status analysis
      const statusAnalysis = {
        ...data,
        statusMessage: this.getStatusMessage(data.paymentStatus),
        canRetry: data.isDeclined || data.isCancelled,
        requiresAction: data.isPending,
        isCompleted: data.isPaid || data.isPreAuth,
        isFinal:
          data.isPaid || data.isDeclined || data.isCancelled || data.isRefunded,
        timeRemaining: this.calculateTimeRemaining(data.transactionDate),
        nextCheckRecommended: this.getNextCheckInterval(data.paymentStatus),
      };

      return {
        success: true,
        data: statusAnalysis,
      };
    } catch (error) {
      console.error("❌ Detailed status check error:", error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Get comprehensive transaction details using ABA PayWay transaction-detail API
   */
  async getTransactionDetails(transactionId) {
    try {
      const reqTime = new Date()
        .toISOString()
        .replace(/[-:T]/g, "")
        .slice(0, 14);
      const hashData = `${reqTime}${this.config.merchantId}${transactionId}`;
      console.log(`🔐 Hash data for transaction details: ${hashData}`);
      console.log(
        `🔐 Using API key: ${this.config.apiKey ? "Present" : "Missing"}`
      );

      const hash = crypto
        .createHmac("sha512", this.config.apiKey)
        .update(hashData)
        .digest("base64");

      const requestData = {
        req_time: reqTime,
        merchant_id: this.config.merchantId,
        tran_id: transactionId,
        hash: hash,
      };

      console.log(`🔍 Getting transaction details for: ${transactionId}`);

      const response = await axios.post(
        `${this.config.baseUrl}/api/payment-gateway/v1/payments/transaction-detail`,
        requestData,
        {
          headers: {
            "Content-Type": "application/json",
          },
          timeout: 15000,
        }
      );

      console.log(`📊 Transaction details response:`, response.data);

      if (
        response.data &&
        response.data.status &&
        response.data.status.code === "00"
      ) {
        const data = response.data.data;

        return {
          success: true,
          data: {
            // Return data in the same format as PayWay API for frontend compatibility
            transaction_id: data.transaction_id,
            payment_status: data.payment_status,
            payment_status_code: data.payment_status_code,
            original_amount: data.original_amount,
            original_currency: data.original_currency,
            payment_amount: data.payment_amount,
            payment_currency: data.payment_currency,
            total_amount: data.total_amount,
            refund_amount: data.refund_amount,
            discount_amount: data.discount_amount,
            apv: data.apv,
            transaction_date: data.transaction_date,
            first_name: data.first_name,
            last_name: data.last_name,
            email: data.email,
            phone: data.phone,
            bank_ref: data.bank_ref,
            payment_type: data.payment_type,
            payer_account: data.payer_account,
            bank_name: data.bank_name,
            card_source: data.card_source,
            transaction_operations: data.transaction_operations,

            // Additional computed fields for convenience
            isPaid: data.payment_status === "APPROVED",
            isPending: data.payment_status === "PENDING",
            isDeclined: data.payment_status === "DECLINED",
            isCancelled: data.payment_status === "CANCELLED",
            isRefunded: data.payment_status === "REFUNDED",
            isPreAuth: data.payment_status === "PRE-AUTH",
          },
        };
      } else {
        return {
          success: false,
          error: response.data?.status?.message || "Unknown error from PayWay",
          code: response.data?.status?.code,
        };
      }
    } catch (error) {
      console.error("❌ Transaction details error:", error);

      if (error.response) {
        console.error("❌ PayWay API Error Response:", error.response.data);
        return {
          success: false,
          error: error.response.data?.status?.message || "PayWay API error",
          code: error.response.data?.status?.code,
          httpStatus: error.response.status,
        };
      }

      return {
        success: false,
        error: error.message,
        type: "network_error",
      };
    }
  }

  /**
   * Verify payment status for manual recheck (for cashier dashboard)
   */
  async verifyPaymentStatus(transactionId) {
    try {
      console.log(`🔍 Manual payment verification for: ${transactionId}`);

      // First try to get comprehensive transaction details
      const detailsResult = await this.getTransactionDetails(transactionId);

      if (detailsResult.success) {
        const details = detailsResult.data;

        return {
          success: true,
          data: {
            transactionId: transactionId,
            verified: true,
            verificationTime: new Date().toISOString(),
            paymentStatus: details.payment_status,
            isPaid: details.isPaid,
            approvalCode: details.apv,
            paymentAmount: details.payment_amount,
            paymentCurrency: details.payment_currency,
            transactionDate: details.transaction_date,
            statusMessage: this.getStatusMessage(details.payment_status),
            canRetry: details.isDeclined || details.isCancelled,
            isFinal:
              details.isPaid ||
              details.isDeclined ||
              details.isCancelled ||
              details.isRefunded,
            // Additional comprehensive details
            comprehensiveDetails: details,
            verificationSource: "transaction_details_api",
            verifiedBy: "cashier_dashboard",
          },
        };
      }

      // Fallback to status check if transaction details fail
      const statusResult = await this.getDetailedTransactionStatus(
        transactionId
      );

      if (!statusResult.success) {
        return {
          success: false,
          error: statusResult.error,
          details: statusResult.details,
        };
      }

      const abaStatus = statusResult.data;

      return {
        success: true,
        data: {
          transactionId: transactionId,
          verified: true,
          verificationTime: new Date().toISOString(),
          paymentStatus: abaStatus.paymentStatus,
          isPaid: abaStatus.isPaid,
          approvalCode: abaStatus.approvalCode,
          paymentAmount: abaStatus.paymentAmount,
          paymentCurrency: abaStatus.paymentCurrency,
          transactionDate: abaStatus.transactionDate,
          statusMessage: abaStatus.statusMessage,
          canRetry: abaStatus.canRetry,
          isFinal: abaStatus.isFinal,
          // Additional verification metadata
          verificationSource: "status_check_fallback",
          verifiedBy: "cashier_dashboard",
        },
      };
    } catch (error) {
      console.error("❌ Error verifying payment status:", error);
      return {
        success: false,
        error: error.message,
        details: error,
      };
    }
  }

  /**
   * Get human-readable status message
   */
  getStatusMessage(paymentStatus) {
    const statusMessages = {
      APPROVED: "Payment completed successfully",
      "PRE-AUTH": "Payment authorized, pending capture",
      PENDING: "Waiting for customer to complete payment",
      DECLINED: "Payment was declined",
      CANCELLED: "Payment was cancelled",
      REFUNDED: "Payment has been refunded",
    };

    return statusMessages[paymentStatus] || "Unknown payment status";
  }

  /**
   * Calculate time remaining for pending transactions
   */
  calculateTimeRemaining(transactionDate) {
    if (!transactionDate) return null;

    try {
      const created = new Date(transactionDate);
      const now = new Date();
      const elapsed = now - created;
      const thirtyMinutes = 30 * 60 * 1000; // 30 minutes in milliseconds
      const remaining = thirtyMinutes - elapsed;

      return remaining > 0 ? Math.ceil(remaining / 1000 / 60) : 0; // minutes remaining
    } catch (error) {
      console.error("❌ Error calculating time remaining:", error);
      return null;
    }
  }

  /**
   * Get recommended interval for next status check
   */
  getNextCheckInterval(paymentStatus) {
    const intervals = {
      PENDING: 3000, // Check every 3 seconds for pending
      APPROVED: 0, // No need to check again
      "PRE-AUTH": 0, // No need to check again
      DECLINED: 0, // No need to check again
      CANCELLED: 0, // No need to check again
      REFUNDED: 0, // No need to check again
    };

    return intervals[paymentStatus] || 5000; // Default 5 seconds
  }

  /**
   * Format amount for display
   */
  formatAmount(amount, currency = "USD") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency,
    }).format(amount);
  }

  /**
   * Validate payment amount
   */
  validateAmount(amount, currency = "USD") {
    const minAmount = currency.toUpperCase() === "USD" ? 0.01 : 100; // 0.01 USD or 100 KHR

    if (!amount || amount < minAmount) {
      throw new Error(`Minimum amount is ${minAmount} ${currency}`);
    }

    return true;
  }
}

const abaQRService = new ABAQRService();
export default abaQRService;
