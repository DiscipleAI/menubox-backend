import express from "express";
import { body, validationResult } from "express-validator";
import { asyncHandler } from "../middleware/errorHandler.js";
import prisma, { handlePrismaError } from "../lib/prisma.js";
import {
  restaurantMiddleware,
  adminMiddleware,
  authMiddleware,
  permissionMiddleware,
} from "../middleware/auth.js";
import { cacheMiddleware } from "../middleware/cache.js";

const router = express.Router();

// Get all restaurants (admin only)
router.get(
  "/",
  authMiddleware,
  adminMiddleware,
  asyncHandler(async (req, res) => {
    const restaurants = await prisma.restaurant.findMany({
      include: {
        _count: {
          select: {
            users: true,
            categories: true,
            menuItems: true,
            tables: true,
            orders: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({
      success: true,
      data: restaurants,
    });
  })
);

// Get restaurant by ID (authenticated)
router.get(
  "/:restaurantId",
  authMiddleware,
  restaurantMiddleware,
  cacheMiddleware(60), // Cache for 1 minute
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        users: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
          },
        },
        _count: {
          select: {
            categories: true,
            menuItems: true,
            tables: true,
            orders: true,
          },
        },
      },
    });

    if (!restaurant) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found",
      });
    }

    res.json({
      success: true,
      data: restaurant,
    });
  })
);

// Get public restaurant info (for customers)
router.get(
  "/:restaurantId/public",
  cacheMiddleware(60), // Cache for 1 minute
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: {
        customization: true, // Include related customization table
        wifiAccess: true, // Include WiFi access control
      },
    });

    if (!restaurant) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found",
      });
    }

    // Return only public information needed by customers
    const publicData = {
      id: restaurant.id,
      name: restaurant.name,
      description: restaurant.description,
      address: restaurant.address,
      phone: restaurant.phone,
      // Transform logo back to frontend format - simplified
      logo: restaurant.logoUrl || null,
      // Transform customization (from related table)
      customization: restaurant.customization,
      // Transform coordinates back to frontend format
      coordinates:
        restaurant.latitude && restaurant.longitude
          ? {
              lat: restaurant.latitude,
              lng: restaurant.longitude,
              formattedAddress: restaurant.formattedAddress,
            }
          : null,
      // Add tax rate and service charge at root level for easier access
      taxRate: parseFloat(restaurant.taxRate),
      serviceCharge: parseFloat(restaurant.serviceCharge),
      // Transform settings back to frontend format
      settings: {
        currency: restaurant.currency,
        taxRate: restaurant.taxRate,
        serviceCharge: restaurant.serviceCharge,
        orderTimeout: restaurant.orderTimeout,
        acceptOrders: restaurant.acceptOrders,
        enableRemoteOrdering: restaurant.enableRemoteOrdering,
        acceptedPaymentMethods: restaurant.acceptedPaymentMethods,
        requirePrepayment: restaurant.requirePrepayment,
        paymentTiming: restaurant.paymentTiming,
        serviceChargeType: restaurant.serviceChargeType,
        autoCompleteOrders: restaurant.autoCompleteOrders,
      },
      // Transform WiFi access control to match frontend expectations
      wifiAccessControl: restaurant.wifiAccess
        ? {
            enabled: restaurant.wifiAccess.enabled,
            allowedIPRanges: restaurant.wifiAccess.allowedIPRanges,
            accessDeniedMessage: restaurant.wifiAccess.accessDeniedMessage,
          }
        : {
            enabled: false,
            allowedIPRanges: [],
            accessDeniedMessage:
              "Please connect to our restaurant WiFi to access the menu.",
          },
    };

    res.json({
      success: true,
      data: publicData,
    });
  })
);

// Update restaurant
router.put(
  "/:restaurantId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_settings"),
  [
    body("name").optional().trim().isLength({ min: 1 }),
    body("address").optional().trim(),
    body("phone").optional().trim(),
    body("email").optional().isEmail().normalizeEmail(),
    body("description").optional().trim(),
    body("website").optional().isURL(),
    body("settings").optional().isObject(),
    body("abaMerchantId").optional().trim(),
    body("abaApiKey").optional().trim(),
    body("logo")
      .optional()
      .custom((value) => {
        // Allow null, string URL, or object (for backward compatibility)
        if (
          value === null ||
          typeof value === "string" ||
          typeof value === "object"
        ) {
          return true;
        }
        throw new Error("Logo must be a URL string, object, or null");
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

    const { restaurantId } = req.params;
    const requestData = { ...req.body };

    console.log(`Updating restaurant ${restaurantId} with data:`, requestData);
    console.log(
      "🖼️ Logo data received:",
      requestData.logo,
      typeof requestData.logo
    );

    // Transform the data to match the new normalized schema
    const updateData = {};

    // Handle basic fields
    if (requestData.name !== undefined) updateData.name = requestData.name;
    if (requestData.description !== undefined)
      updateData.description = requestData.description;
    if (requestData.address !== undefined)
      updateData.address = requestData.address;
    if (requestData.phone !== undefined) updateData.phone = requestData.phone;
    if (requestData.email !== undefined) updateData.email = requestData.email;

    // Handle payment settings at root level (from PaymentSettings component)
    if (requestData.paymentTiming !== undefined) {
      console.log(
        `Setting paymentTiming from root level: ${requestData.paymentTiming}`
      );
      updateData.paymentTiming = requestData.paymentTiming;
    }
    if (requestData.requirePrepayment !== undefined)
      updateData.requirePrepayment = requestData.requirePrepayment;
    if (requestData.acceptedPaymentMethods !== undefined)
      updateData.acceptedPaymentMethods = requestData.acceptedPaymentMethods;
    if (requestData.serviceChargeType !== undefined)
      updateData.serviceChargeType = requestData.serviceChargeType;
    if (requestData.taxRate !== undefined)
      updateData.taxRate = requestData.taxRate;
    if (requestData.serviceCharge !== undefined)
      updateData.serviceCharge = requestData.serviceCharge;

    // Handle ABA PayWay credentials
    if (requestData.abaMerchantId !== undefined) {
      console.log(`Setting ABA Merchant ID: ${requestData.abaMerchantId}`);
      updateData.abaMerchantId = requestData.abaMerchantId;
    }
    if (requestData.abaApiKey !== undefined) {
      console.log(
        `Setting ABA API Key: ${requestData.abaApiKey ? "[REDACTED]" : "null"}`
      );
      updateData.abaApiKey = requestData.abaApiKey;
    }

    // Handle logo transformation - simplified to just URL
    if (requestData.logo !== undefined) {
      if (requestData.logo === null) {
        // Remove logo
        console.log("Removing logo from restaurant");
        updateData.logoUrl = null;
      } else if (
        typeof requestData.logo === "object" &&
        requestData.logo !== null
      ) {
        // Update logo URL
        console.log("Updating logo URL:", requestData.logo.url);
        if (requestData.logo.url !== undefined) {
          updateData.logoUrl = requestData.logo.url;
        }
      } else if (typeof requestData.logo === "string") {
        // Direct URL string
        console.log("Setting logo URL directly:", requestData.logo);
        updateData.logoUrl = requestData.logo;
      }
    }

    // Handle coordinates transformation
    if (requestData.coordinates !== undefined) {
      if (requestData.coordinates === null) {
        updateData.latitude = null;
        updateData.longitude = null;
        updateData.formattedAddress = null;
      } else if (
        typeof requestData.coordinates === "object" &&
        requestData.coordinates !== null
      ) {
        if (requestData.coordinates.lat !== undefined)
          updateData.latitude = requestData.coordinates.lat;
        if (requestData.coordinates.lng !== undefined)
          updateData.longitude = requestData.coordinates.lng;
        if (requestData.coordinates.formattedAddress !== undefined)
          updateData.formattedAddress =
            requestData.coordinates.formattedAddress;
      }
    }

    // Handle settings transformation (flatten nested settings object)
    if (
      requestData.settings !== undefined &&
      typeof requestData.settings === "object" &&
      requestData.settings !== null
    ) {
      const settings = requestData.settings;
      if (settings.currency !== undefined)
        updateData.currency = settings.currency;
      if (settings.taxRate !== undefined) updateData.taxRate = settings.taxRate;
      if (settings.serviceCharge !== undefined)
        updateData.serviceCharge = settings.serviceCharge;
      if (settings.orderTimeout !== undefined)
        updateData.orderTimeout = settings.orderTimeout;
      if (settings.acceptOrders !== undefined)
        updateData.acceptOrders = settings.acceptOrders;
      if (settings.enableRemoteOrdering !== undefined)
        updateData.enableRemoteOrdering = settings.enableRemoteOrdering;
      if (settings.acceptedPaymentMethods !== undefined)
        updateData.acceptedPaymentMethods = settings.acceptedPaymentMethods;
      if (settings.requirePrepayment !== undefined)
        updateData.requirePrepayment = settings.requirePrepayment;
      if (settings.paymentTiming !== undefined) {
        console.log(
          `Setting paymentTiming from nested settings: ${settings.paymentTiming}`
        );
        updateData.paymentTiming = settings.paymentTiming;
      }
      if (settings.serviceChargeType !== undefined)
        updateData.serviceChargeType = settings.serviceChargeType;
      if (settings.autoCompleteOrders !== undefined)
        updateData.autoCompleteOrders = settings.autoCompleteOrders;
    }

    console.log("Transformed update data:", updateData);

    // Handle customization updates separately if provided
    let customizationUpdate = null;
    if (requestData.customization !== undefined) {
      customizationUpdate = {
        upsert: {
          create: requestData.customization,
          update: requestData.customization,
        },
      };
    }

    // Handle wifiAccessControl updates separately if provided
    let wifiAccessUpdate = null;
    if (requestData.wifiAccessControl !== undefined) {
      wifiAccessUpdate = {
        upsert: {
          create: requestData.wifiAccessControl,
          update: requestData.wifiAccessControl,
        },
      };
    }

    const updatedRestaurant = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        ...updateData,
        ...(customizationUpdate && { customization: customizationUpdate }),
        ...(wifiAccessUpdate && { wifiAccess: wifiAccessUpdate }),
      },
      include: {
        customization: true,
        wifiAccess: true,
      },
    });

    console.log(`✅ Restaurant ${restaurantId} updated successfully`);

    // Transform the response back to frontend format
    const responseData = {
      ...updatedRestaurant,
      // Transform logo field back to frontend format - simplified
      logo: updatedRestaurant.logoUrl || null,
      // Transform coordinates back to nested object
      coordinates:
        updatedRestaurant.latitude && updatedRestaurant.longitude
          ? {
              lat: updatedRestaurant.latitude,
              lng: updatedRestaurant.longitude,
              formattedAddress: updatedRestaurant.formattedAddress,
            }
          : null,
      // Add tax rate and service charge at root level for easier access
      taxRate: parseFloat(updatedRestaurant.taxRate),
      serviceCharge: parseFloat(updatedRestaurant.serviceCharge),
      // Add ABA PayWay credentials at root level
      abaMerchantId: updatedRestaurant.abaMerchantId,
      abaApiKey: updatedRestaurant.abaApiKey,
      // Transform settings back to nested object
      settings: {
        currency: updatedRestaurant.currency,
        taxRate: updatedRestaurant.taxRate,
        serviceCharge: updatedRestaurant.serviceCharge,
        orderTimeout: updatedRestaurant.orderTimeout,
        acceptOrders: updatedRestaurant.acceptOrders,
        enableRemoteOrdering: updatedRestaurant.enableRemoteOrdering,
        acceptedPaymentMethods: updatedRestaurant.acceptedPaymentMethods,
        requirePrepayment: updatedRestaurant.requirePrepayment,
        paymentTiming: updatedRestaurant.paymentTiming,
        serviceChargeType: updatedRestaurant.serviceChargeType,
        autoCompleteOrders: updatedRestaurant.autoCompleteOrders,
      },
      // Transform customization and wifiAccessControl
      customization: updatedRestaurant.customization,
      wifiAccessControl: updatedRestaurant.wifiAccess
        ? {
            enabled: updatedRestaurant.wifiAccess.enabled,
            allowedIPRanges: updatedRestaurant.wifiAccess.allowedIPRanges,
            accessDeniedMessage:
              updatedRestaurant.wifiAccess.accessDeniedMessage,
          }
        : {
            enabled: false,
            allowedIPRanges: [],
            accessDeniedMessage:
              "Please connect to our restaurant WiFi to access the menu.",
          },
    };

    res.json({
      success: true,
      message: "Restaurant updated successfully",
      data: responseData,
    });
  })
);

// Get restaurant tables
router.get(
  "/:restaurantId/tables",
  authMiddleware,
  restaurantMiddleware,
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;

    const tables = await prisma.table.findMany({
      where: { restaurantId },
      orderBy: { tableNumber: "asc" },
    });

    res.json({
      success: true,
      data: tables,
    });
  })
);

// Get single table (public endpoint for customer access)
router.get(
  "/:restaurantId/tables/:tableId/public",
  asyncHandler(async (req, res) => {
    const { restaurantId, tableId } = req.params;

    const table = await prisma.table.findFirst({
      where: {
        id: tableId,
        restaurantId: restaurantId,
      },
    });

    if (!table) {
      return res.status(404).json({
        success: false,
        message: "Table not found",
      });
    }

    // Return only public table information
    res.json({
      success: true,
      data: {
        id: table.id,
        tableNumber: table.tableNumber,
        capacity: table.capacity,
        location: table.location,
        isActive: table.isActive,
      },
    });
  })
);

// Create table
router.post(
  "/:restaurantId/tables",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_tables"),
  [
    body("tableNumber").notEmpty().trim(),
    body("capacity").isInt({ min: 1 }),
    body("location").optional().trim(),
    body("isActive").optional().isBoolean(),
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

    const { restaurantId } = req.params;
    const {
      tableNumber,
      capacity,
      location,
      isActive = true,
      qrCode,
    } = req.body;

    // Check if table number already exists
    const existingTable = await prisma.table.findFirst({
      where: {
        restaurantId,
        tableNumber,
      },
    });

    if (existingTable) {
      return res.status(409).json({
        success: false,
        message: "Table number already exists",
      });
    }

    const newTable = await prisma.table.create({
      data: {
        tableNumber,
        capacity,
        location: location || "",
        isActive,
        qrCode: qrCode || `${restaurantId}-${tableNumber}-${Date.now()}`,
        restaurantId,
      },
    });

    res.status(201).json({
      success: true,
      message: "Table created successfully",
      data: newTable,
    });
  })
);

// Update table
router.put(
  "/:restaurantId/tables/:tableId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_tables"),
  [
    body("tableNumber").optional().notEmpty().trim(),
    body("capacity").optional().isInt({ min: 1 }),
    body("location").optional().trim(),
    body("isActive").optional().isBoolean(),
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

    const { restaurantId, tableId } = req.params;
    const updateData = { ...req.body };

    // If updating table number, check for conflicts
    if (req.body.tableNumber) {
      const existingTable = await prisma.table.findFirst({
        where: {
          restaurantId,
          tableNumber: req.body.tableNumber,
          NOT: { id: tableId },
        },
      });

      if (existingTable) {
        return res.status(409).json({
          success: false,
          message: "Table number already exists",
        });
      }
    }

    const updatedTable = await prisma.table.update({
      where: { id: tableId },
      data: updateData,
    });

    res.json({
      success: true,
      message: "Table updated successfully",
      data: updatedTable,
    });
  })
);

// Delete table
router.delete(
  "/:restaurantId/tables/:tableId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_tables"),
  asyncHandler(async (req, res) => {
    const { tableId } = req.params;

    await prisma.table.delete({
      where: { id: tableId },
    });

    res.json({
      success: true,
      message: "Table deleted successfully",
    });
  })
);

// Get restaurant categories
router.get(
  "/:restaurantId/categories",
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;

    const categories = await prisma.category.findMany({
      where: { restaurantId },
      include: {
        _count: {
          select: { menuItems: true },
        },
      },
      orderBy: { order: "asc" },
    });

    res.json({
      success: true,
      data: categories,
    });
  })
);

// Create category
router.post(
  "/:restaurantId/categories",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_menu"),
  [
    body("name").trim().isLength({ min: 1 }),
    body("description").optional().trim(),
    body("order").optional().isInt({ min: 0 }),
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

    const { restaurantId } = req.params;
    const { name, description, order = 0 } = req.body;

    const newCategory = await prisma.category.create({
      data: {
        name,
        description: description || "",
        order,
        restaurantId,
        isActive: true,
      },
    });

    res.status(201).json({
      success: true,
      message: "Category created successfully",
      data: newCategory,
    });
  })
);

// Update category
router.put(
  "/:restaurantId/categories/:categoryId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_menu"),
  [
    body("name").optional().trim().isLength({ min: 1 }),
    body("description").optional().trim(),
    body("order").optional().isInt({ min: 0 }),
    body("isActive").optional().isBoolean(),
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

    const { categoryId } = req.params;
    const updateData = { ...req.body };

    const updatedCategory = await prisma.category.update({
      where: { id: categoryId },
      data: updateData,
    });

    res.json({
      success: true,
      message: "Category updated successfully",
      data: updatedCategory,
    });
  })
);

// Delete category
router.delete(
  "/:restaurantId/categories/:categoryId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_menu"),
  asyncHandler(async (req, res) => {
    const { categoryId } = req.params;

    // Delete category (menu items will be deleted automatically due to cascade)
    const deletedCategory = await prisma.category.delete({
      where: { id: categoryId },
      include: {
        _count: {
          select: { menuItems: true },
        },
      },
    });

    res.json({
      success: true,
      message: `Category and ${deletedCategory._count.menuItems} menu items deleted successfully`,
    });
  })
);

// Batch update categories order
router.patch(
  "/:restaurantId/categories/reorder",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_menu"),
  asyncHandler(async (req, res) => {
    const { categories } = req.body;

    if (!Array.isArray(categories)) {
      return res.status(400).json({
        success: false,
        message: "Categories array is required",
      });
    }

    try {
      // Update each category's order using Prisma transaction
      await prisma.$transaction(
        categories.map(({ id, order }) =>
          prisma.category.update({
            where: { id },
            data: { order },
          })
        )
      );

      res.json({
        success: true,
        message: "Categories reordered successfully",
      });
    } catch (error) {
      console.error("Error reordering categories:", error);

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
        message: "Failed to reorder categories",
        error: error.message,
      });
    }
  })
);

export default router;
