import { verifyToken } from "../config/jwt.js";
import prisma from "../lib/prisma.js";

// Middleware to verify JWT token and get user from PostgreSQL
const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "No token provided or invalid format",
      });
    }

    const token = authHeader.split("Bearer ")[1];

    // Verify the JWT token
    const decodedToken = verifyToken(token);

    // Get user data from PostgreSQL
    const user = await prisma.user.findUnique({
      where: { id: decodedToken.userId },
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

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found",
      });
    }

    if (!user.isActive) {
      return res.status(401).json({
        success: false,
        message: "User account is inactive",
      });
    }

    // Attach user info to request
    req.user = {
      uid: user.uid,
      email: user.email,
      id: user.id,
      name: user.name,
      role: user.role,
      restaurantId: user.restaurantId,
      permissions: user.permissions,
      isActive: user.isActive,
      restaurant: user.restaurant,
    };

    next();
  } catch (error) {
    console.error("Auth middleware error:", error);

    // Provide specific error messages for different error types
    let message = "Invalid or expired token";

    if (error.name === "TokenExpiredError") {
      message = "Token has expired. Please login again.";
    } else if (error.name === "JsonWebTokenError") {
      message = "Invalid token. Please login again.";
    } else if (error.name === "NotBeforeError") {
      message = "Token not active yet. Please login again.";
    }

    return res.status(401).json({
      success: false,
      message: message,
      code: error.name || "auth/unknown-error",
    });
  }
};

// Middleware to check if user is admin
const adminMiddleware = (req, res, next) => {
  if (!req.user || req.user.role !== "ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Admin access required",
    });
  }
  next();
};

// Middleware to check if user belongs to restaurant
const restaurantMiddleware = (req, res, next) => {
  const restaurantId = req.params.restaurantId || req.body.restaurantId;

  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  // Admin can access any restaurant
  if (req.user.role === "ADMIN") {
    return next();
  }

  // Check if user belongs to the restaurant
  if (req.user.restaurantId !== restaurantId) {
    return res.status(403).json({
      success: false,
      message: "Access denied to this restaurant",
    });
  }

  next();
};

// Middleware to check if user is staff or admin
const staffMiddleware = (req, res, next) => {
  if (
    !req.user ||
    !["ADMIN", "MANAGER", "STAFF", "CASHIER", "KITCHEN_STAFF"].includes(
      req.user.role
    )
  ) {
    return res.status(403).json({
      success: false,
      message: "Staff access required",
    });
  }
  next();
};

// Role-based permissions mapping - matches your frontend types
const ROLE_PERMISSIONS = {
  ADMIN: [
    "view_dashboard",
    "manage_orders",
    "view_orders",
    "update_order_status",
    "manage_menu",
    "view_menu",
    "manage_tables",
    "view_tables",
    "manage_qr_codes",
    "view_qr_codes",
    "access_cashier",
    "process_payments",
    "view_financial",
    "manage_financial",
    "view_feedback",
    "manage_feedback",
    "manage_settings",
    "view_settings",
    "manage_staff",
    "view_staff",
    "kitchen_operations",
    "order_preparation",
  ],
  MANAGER: [
    "view_dashboard",
    "manage_orders",
    "view_orders",
    "update_order_status",
    "manage_menu",
    "view_menu",
    "manage_tables",
    "view_tables",
    "manage_qr_codes",
    "view_qr_codes",
    "access_cashier",
    "process_payments",
    "view_financial",
    "view_feedback",
    "manage_feedback",
    "view_settings",
    "view_staff",
    "kitchen_operations",
    "order_preparation",
  ],
  CASHIER: [
    "view_dashboard",
    "view_orders",
    "update_order_status",
    "view_menu",
    "view_tables",
    "view_qr_codes",
    "view_settings",
    "access_cashier",
    "process_payments",
  ],
  KITCHEN_STAFF: [
    "view_dashboard",
    "view_orders",
    "update_order_status",
    "view_menu",
    "kitchen_operations",
    "order_preparation",
  ],
  STAFF: ["view_dashboard", "view_orders", "view_menu", "view_tables"],
  CUSTOMER: [],
};

// Helper function to check if user has permission
const hasPermission = (user, permission) => {
  if (!user) return false;

  // Admin users have all permissions
  if (user.role === "ADMIN") {
    return true;
  }

  // Custom permissions override role-based permissions
  if (user.permissions && Array.isArray(user.permissions)) {
    return user.permissions.includes(permission);
  }

  // Use role-based permissions
  const rolePermissions = ROLE_PERMISSIONS[user.role] || [];
  return rolePermissions.includes(permission);
};

// Middleware to check specific permissions
const permissionMiddleware = (requiredPermission) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!hasPermission(req.user, requiredPermission)) {
      return res.status(403).json({
        success: false,
        message: `Permission denied. Required permission: ${requiredPermission}`,
      });
    }

    next();
  };
};

export {
  authMiddleware,
  adminMiddleware,
  restaurantMiddleware,
  staffMiddleware,
  permissionMiddleware,
  hasPermission,
};
