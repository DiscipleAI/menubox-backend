import express from "express";
import { body, validationResult } from "express-validator";
import bcrypt from "bcryptjs";
import { generateToken } from "../config/jwt.js";
import prisma, { handlePrismaError } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

// Register new user
router.post(
  "/register",
  [
    body("email").isEmail().normalizeEmail(),
    body("password").isLength({ min: 6 }),
    body("name").trim().isLength({ min: 1 }),
    body("restaurantName").optional().trim(),
    body("restaurantDescription").optional().trim(),
    body("restaurantAddress").optional().trim(),
    body("restaurantPhone").optional().trim(),
    body("restaurantEmail").optional().isEmail().normalizeEmail(),
    body("role")
      .optional()
      .isIn([
        "ADMIN",
        "MANAGER",
        "CASHIER",
        "KITCHEN_STAFF",
        "STAFF",
        "CUSTOMER",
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

    const {
      email,
      password,
      name,
      restaurantName,
      restaurantDescription,
      restaurantAddress,
      restaurantPhone,
      restaurantEmail,
      role = "ADMIN",
    } = req.body;

    try {
      // Check if user already exists
      const existingUser = await prisma.user.findUnique({
        where: { email },
      });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "User already exists with this email",
        });
      }

      // Hash password
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(password, saltRounds);

      let restaurantId = null;

      // If registering as restaurant admin, create restaurant first
      if (role === "ADMIN" && restaurantName) {
        const restaurant = await prisma.restaurant.create({
          data: {
            name: restaurantName,
            description: restaurantDescription || "",
            address: restaurantAddress || "",
            phone: restaurantPhone || "",
            email: restaurantEmail || email,
            // Basic restaurant settings
            currency: "USD",
            taxRate: 0.08,
            serviceCharge: 0.1,
            orderTimeout: 30,
            acceptOrders: true,
            acceptedPaymentMethods: ["cash", "card"],
            requirePrepayment: false,
            paymentTiming: "after",
            serviceChargeType: "percentage",
            receiptPrintSize: "standard",
            autoCompleteOrders: false,
          },
        });
        restaurantId = restaurant.id;

        // Create default notification settings
        await prisma.restaurantNotification.create({
          data: {
            restaurantId: restaurant.id,
            newOrderSound: true,
            orderStatusSound: true,
            paymentSound: true,
            soundVolume: 1.0,
            enableDesktopNotifications: true,
            enableEmailNotifications: false,
            emailAddress: restaurantEmail || email,
            notificationFrequency: "immediate",
          },
        });

        // Create default customization settings
        await prisma.restaurantCustomization.create({
          data: {
            restaurantId: restaurant.id,
            restaurantName: restaurantName,
            primaryColor: "#7C3AED",
            secondaryColor: "#DB2777",
            backgroundColor: "#FAF5FF",
            textColor: "#111827",
            accentColor: "#F97316",
            fontFamily: "Inter",
            layout: "grid",
            menuStyle: "professional",
          },
        });

        // Create default WiFi access control
        await prisma.restaurantWifiAccess.create({
          data: {
            restaurantId: restaurant.id,
            enabled: false,
            allowedIPRanges: [],
            accessDeniedMessage:
              "Please connect to our restaurant WiFi to access the menu.",
          },
        });
      }

      // Define default permissions based on role
      const getDefaultPermissions = (userRole) => {
        switch (userRole) {
          case "ADMIN":
            return [
              "manage_menu",
              "manage_orders",
              "manage_tables",
              "manage_users",
              "view_dashboard",
              "manage_qr_codes",
              "view_analytics",
              "manage_settings",
              "update_order_status",
              "view_orders",
              "create_orders",
              "cancel_orders",
            ];
          case "MANAGER":
            return [
              "manage_menu",
              "manage_orders",
              "manage_tables",
              "view_dashboard",
              "view_analytics",
              "update_order_status",
              "view_orders",
              "create_orders",
            ];
          case "CASHIER":
            return [
              "view_orders",
              "update_order_status",
              "create_orders",
              "view_dashboard",
            ];
          case "KITCHEN_STAFF":
            return ["view_orders", "update_order_status"];
          case "STAFF":
            return ["view_orders"];
          default:
            return [];
        }
      };

      // Create user in PostgreSQL
      const user = await prisma.user.create({
        data: {
          uid: `user_${Date.now()}_${Math.random()
            .toString(36)
            .substring(2, 11)}`, // Generate unique ID
          email,
          name,
          role,
          restaurantId,
          password: hashedPassword,
          isActive: true,
          permissions: getDefaultPermissions(role), // Set default permissions based on role
        },
      });

      // Generate JWT token
      const token = generateToken({
        userId: user.id,
        uid: user.uid,
        email: user.email,
        role: user.role,
        restaurantId: user.restaurantId,
      });

      res.status(201).json({
        success: true,
        message: "User registered successfully",
        data: {
          uid: user.uid,
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          restaurantId: user.restaurantId,
          token,
        },
      });
    } catch (error) {
      console.error("Registration error:", error);
      console.error("Error details:", {
        code: error.code,
        message: error.message,
        email: email,
        timestamp: new Date().toISOString(),
      });

      // Handle Prisma errors
      if (error.code && error.code.startsWith("P")) {
        const prismaError = handlePrismaError(error);
        return res.status(prismaError.status).json({
          success: false,
          message: prismaError.message,
        });
      }

      throw error;
    }
  })
);

// Login user with email and password
router.post(
  "/login",
  [
    body("email").isEmail().normalizeEmail(),
    body("password").isLength({ min: 1 }),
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

    const { email, password } = req.body;

    try {
      // Find user by email
      const user = await prisma.user.findUnique({
        where: { email },
        include: {
          restaurant: {
            select: {
              id: true,
              name: true,
              email: true,
              currency: true,
              taxRate: true,
              serviceCharge: true,
              acceptOrders: true,
            },
          },
        },
      });

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password",
        });
      }

      // Verify password
      const isPasswordValid = await bcrypt.compare(password, user.password);

      if (!isPasswordValid) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password",
        });
      }

      // Generate JWT token
      const token = generateToken({
        userId: user.id,
        uid: user.uid,
        email: user.email,
        role: user.role,
        restaurantId: user.restaurantId,
      });

      // Update last login
      await prisma.user.update({
        where: { id: user.id },
        data: {
          updatedAt: new Date(),
        },
      });

      res.json({
        success: true,
        message: "Login successful",
        data: {
          uid: user.uid,
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          restaurantId: user.restaurantId,
          permissions: user.permissions,
          isActive: user.isActive,
          restaurant: user.restaurant,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
          token,
        },
      });
    } catch (error) {
      console.error("Login error:", error);

      // Handle Prisma errors
      if (error.code && error.code.startsWith("P")) {
        const prismaError = handlePrismaError(error);
        return res.status(prismaError.status).json({
          success: false,
          message: prismaError.message,
        });
      }

      res.status(500).json({
        success: false,
        message: "Login failed",
      });
    }
  })
);

// Get current user profile
router.get(
  "/profile",
  authMiddleware,
  asyncHandler(async (req, res) => {
    // SECURITY FIX: Always fetch fresh user data from database
    // to ensure role and permissions haven't been tampered with
    const freshUser = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!freshUser || !freshUser.isActive) {
      return res.status(401).json({
        success: false,
        message: "User account is not active or not found",
      });
    }

    res.json({
      success: true,
      data: {
        uid: freshUser.uid,
        email: freshUser.email,
        id: freshUser.id,
        name: freshUser.name,
        role: freshUser.role,
        restaurantId: freshUser.restaurantId,
        permissions: freshUser.permissions,
        isActive: freshUser.isActive,
        restaurant: freshUser.restaurant,
      },
    });
  })
);

// Update user profile
router.put(
  "/profile",
  authMiddleware,
  [
    body("name").optional().trim().isLength({ min: 1 }),
    body("phone").optional().trim(),
    body("address").optional().trim(),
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

    const { name, phone, address } = req.body;
    const updateData = {};

    if (name) updateData.name = name;
    if (phone) updateData.phone = phone;
    if (address) updateData.address = address;

    await prisma.user.update({
      where: { id: req.user.id },
      data: updateData,
    });

    res.json({
      success: true,
      message: "Profile updated successfully",
    });
  })
);

// Logout (JWT tokens are stateless, so we just return success)
router.post(
  "/logout",
  authMiddleware,
  asyncHandler(async (req, res) => {
    try {
      console.log(
        "🚪 Backend: User logout request received for UID:",
        req.user.uid
      );

      // With JWT, logout is handled on the client side by removing the token
      // Here we could implement a token blacklist using Redis if needed

      // Optional: Update last activity timestamp
      await prisma.user.update({
        where: { id: req.user.id },
        data: { updatedAt: new Date() },
      });

      console.log("✅ Backend: User logged out successfully");

      res.json({
        success: true,
        message: "Logged out successfully",
      });
    } catch (error) {
      console.error("❌ Backend logout error:", error);
      // Still return success to prevent frontend errors
      res.json({
        success: true,
        message: "Logged out successfully",
      });
    }
  })
);

// Delete user account
router.delete(
  "/account",
  authMiddleware,
  asyncHandler(async (req, res) => {
    try {
      // Delete user from PostgreSQL (cascade will handle related records)
      await prisma.user.delete({
        where: { id: req.user.id },
      });

      res.json({
        success: true,
        message: "Account deleted successfully",
      });
    } catch (error) {
      console.error("Account deletion error:", error);
      throw error;
    }
  })
);

// Development only: Delete user by email (for testing)
if (process.env.NODE_ENV === "development") {
  router.delete(
    "/test/user/:email",
    asyncHandler(async (req, res) => {
      try {
        const { email } = req.params;

        // Find user by email
        const user = await prisma.user.findUnique({
          where: { email },
          include: { restaurant: true },
        });

        if (!user) {
          return res.status(404).json({
            success: false,
            message: "User not found",
          });
        }

        // Delete user from PostgreSQL (cascade will handle restaurant and related records)
        await prisma.user.delete({
          where: { id: user.id },
        });

        res.json({
          success: true,
          message: `Test user ${email} deleted successfully`,
        });
      } catch (error) {
        console.error("Test user deletion error:", error);
        throw error;
      }
    })
  );
}

// Fix existing admin users without permissions (temporary endpoint)
router.post(
  "/fix-admin-permissions",
  asyncHandler(async (req, res) => {
    try {
      // Find all admin users without permissions
      const adminUsers = await prisma.user.findMany({
        where: {
          role: "ADMIN",
          permissions: {
            isEmpty: true,
          },
        },
      });

      console.log(`Found ${adminUsers.length} admin users without permissions`);

      // Update each admin user with default permissions
      const adminPermissions = [
        "manage_menu",
        "manage_orders",
        "manage_tables",
        "manage_users",
        "view_dashboard",
        "manage_qr_codes",
        "view_analytics",
        "manage_settings",
        "update_order_status",
        "view_orders",
        "create_orders",
        "cancel_orders",
      ];

      for (const user of adminUsers) {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            permissions: adminPermissions,
          },
        });
        console.log(`Updated permissions for admin user: ${user.email}`);
      }

      res.json({
        success: true,
        message: `Updated permissions for ${adminUsers.length} admin users`,
        data: {
          updatedUsers: adminUsers.length,
        },
      });
    } catch (error) {
      console.error("Error fixing admin permissions:", error);
      res.status(500).json({
        success: false,
        message: "Failed to fix admin permissions",
        error: error.message,
      });
    }
  })
);

export default router;
