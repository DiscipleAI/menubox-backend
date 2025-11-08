import express from "express";
import { body, validationResult } from "express-validator";
import prisma, { handlePrismaError } from "../lib/prisma.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import {
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware,
} from "../middleware/auth.js";
import { cacheMiddleware } from "../middleware/cache.js";

const router = express.Router();

// Get menu items for a restaurant (public endpoint for customers)
router.get(
  "/:restaurantId/items",
  cacheMiddleware(60), // Cache for 1 minute
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;
    const { categoryId, available } = req.query;

    let whereClause = { restaurantId };

    // Filter by category if specified
    if (categoryId) {
      whereClause.categoryId = categoryId;
    }

    // Filter by availability if specified
    if (available !== undefined) {
      whereClause.isAvailable = available === "true";
    }

    const menuItems = await prisma.menuItem.findMany({
      where: whereClause,
      include: {
        category: {
          select: {
            id: true,
            name: true,
          },
        },
        options: {
          include: {
            choices: true,
          },
        },
      },
      orderBy: [{ category: { order: "asc" } }, { order: "asc" }],
    });

    // Transform data to match frontend expectations
    const allItems = menuItems.map((item) => ({
      id: item.id,
      categoryId: item.categoryId,
      categoryName: item.category.name,
      name: item.name,
      description: item.description,
      price: parseFloat(item.price), // Convert Decimal to number
      basePrice: parseFloat(item.basePrice || item.price), // Convert Decimal to number
      image: item.image,
      isVegetarian: item.isVegetarian,
      isVegan: item.isVegan,
      isGlutenFree: item.isGlutenFree,
      isSpicy: item.isSpicy,
      preparationTime: item.preparationTime,
      isAvailable: item.isAvailable,
      isActive: item.isActive,
      order: item.order,
      // Transform normalized options back to frontend format
      options: item.options.map((option) => ({
        id: option.id,
        name: option.name,
        description: option.description,
        type: option.type,
        requirement: option.requirement,
        options: option.choices.map((choice) => ({
          id: choice.id,
          name: choice.name,
          description: choice.description,
          pricingType: choice.pricingType,
          price: parseFloat(choice.price), // Convert Decimal to number
          isDefault: Boolean(choice.isDefault), // Ensure boolean
          isAvailable: Boolean(choice.isAvailable), // Ensure boolean
        })),
      })),
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    }));

    console.log(
      `📤 Returning ${allItems.length} total menu items for restaurant ${restaurantId}`
    );

    res.json({
      success: true,
      data: allItems,
    });
  })
);

// Get single menu item (public)
router.get(
  "/:restaurantId/items/:itemId",
  cacheMiddleware(60), // Cache for 1 minute
  asyncHandler(async (req, res) => {
    const { restaurantId, itemId } = req.params;

    const menuItem = await prisma.menuItem.findFirst({
      where: {
        id: itemId,
        restaurantId: restaurantId,
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
          },
        },
        options: {
          include: {
            choices: true,
          },
        },
      },
    });

    if (!menuItem) {
      return res.status(404).json({
        success: false,
        message: "Menu item not found",
      });
    }

    res.json({
      success: true,
      data: {
        id: menuItem.id,
        categoryId: menuItem.categoryId,
        categoryName: menuItem.category.name,
        name: menuItem.name,
        description: menuItem.description,
        price: parseFloat(menuItem.price), // Convert Decimal to number
        basePrice: parseFloat(menuItem.basePrice || menuItem.price), // Convert Decimal to number
        image: menuItem.image,
        isVegetarian: menuItem.isVegetarian,
        isVegan: menuItem.isVegan,
        isGlutenFree: menuItem.isGlutenFree,
        isSpicy: menuItem.isSpicy,
        preparationTime: menuItem.preparationTime,
        isAvailable: menuItem.isAvailable,
        isActive: menuItem.isActive,
        order: menuItem.order,
        // Transform normalized options back to frontend format
        options: menuItem.options.map((option) => ({
          id: option.id,
          name: option.name,
          description: option.description,
          type: option.type,
          requirement: option.requirement,
          options: option.choices.map((choice) => ({
            id: choice.id,
            name: choice.name,
            description: choice.description,
            pricingType: choice.pricingType,
            price: parseFloat(choice.price), // Convert Decimal to number
            isDefault: Boolean(choice.isDefault), // Ensure boolean
            isAvailable: Boolean(choice.isAvailable), // Ensure boolean
          })),
        })),
        createdAt: menuItem.createdAt,
        updatedAt: menuItem.updatedAt,
      },
    });
  })
);

// Get menu items for a specific category (admin endpoint)
router.get(
  "/:restaurantId/categories/:categoryId/items",
  authMiddleware,
  restaurantMiddleware,
  asyncHandler(async (req, res) => {
    const { restaurantId, categoryId } = req.params;
    const { available } = req.query;

    let whereClause = {
      restaurantId,
      categoryId,
    };

    // Filter by availability if specified
    if (available !== undefined) {
      whereClause.isAvailable = available === "true";
    }

    const items = await prisma.menuItem.findMany({
      where: whereClause,
      include: {
        category: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { order: "asc" },
    });

    // Transform data to match frontend expectations
    const transformedItems = items.map((item) => ({
      id: item.id,
      categoryId: item.categoryId,
      categoryName: item.category.name,
      name: item.name,
      description: item.description,
      price: item.price,
      image: item.image,
      isVegetarian: item.isVegetarian,
      isVegan: item.isVegan,
      isGlutenFree: item.isGlutenFree,
      isSpicy: item.isSpicy,
      preparationTime: item.preparationTime,
      isAvailable: item.isAvailable,
      isActive: item.isActive,
      order: item.order,
      nutritionalInfo: item.nutritionalInfo,
      options: item.options,
      variants: item.variants,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    }));

    res.json({
      success: true,
      data: transformedItems,
    });
  })
);

// Create menu item (authenticated) - now requires categoryId in URL
router.post(
  "/:restaurantId/categories/:categoryId/items",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_menu"),
  [
    body("name").trim().isLength({ min: 1 }),
    body("description").optional().trim(),
    body("price").isFloat({ min: 0 }),
    body("preparationTime").optional().isInt({ min: 1 }),
    body("isVegetarian").optional().isBoolean(),
    body("isVegan").optional().isBoolean(),
    body("isGlutenFree").optional().isBoolean(),
    body("isSpicy").optional().isBoolean(),
    body("isAvailable").optional().isBoolean(),
    body("options").optional().isArray(),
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

    const { restaurantId, categoryId } = req.params;
    const {
      name,
      description,
      price,
      image,
      preparationTime = 15,
      isVegetarian = false,
      isVegan = false,
      isGlutenFree = false,
      isSpicy = false,
      isAvailable = true,
      order,
      options = [],
    } = req.body;

    console.log("📝 Creating menu item with data:", {
      name,
      description,
      price,
      image,
      preparationTime,
      isVegetarian,
      isVegan,
      isGlutenFree,
      isSpicy,
      isAvailable,
      order,
      options,
    });

    // Verify category exists
    const category = await prisma.category.findFirst({
      where: {
        id: categoryId,
        restaurantId,
      },
    });

    if (!category) {
      return res.status(400).json({
        success: false,
        message: "Category not found",
      });
    }

    // Calculate next order value if not provided
    let nextOrder = order;
    if (nextOrder === undefined || nextOrder === null) {
      const lastItem = await prisma.menuItem.findFirst({
        where: {
          restaurantId,
          categoryId,
        },
        orderBy: { order: "desc" },
      });

      nextOrder = lastItem ? (lastItem.order || 0) + 1 : 0;
    }

    // Create menu item in PostgreSQL (without options first)
    const newMenuItem = await prisma.menuItem.create({
      data: {
        name,
        description: description || "",
        price: parseFloat(price),
        basePrice: parseFloat(price), // Set basePrice same as price initially
        image: image || "",
        isVegetarian: isVegetarian || false,
        isVegan: isVegan || false,
        isGlutenFree: isGlutenFree || false,
        isSpicy: isSpicy || false,
        preparationTime,
        isAvailable: isAvailable !== false,
        order: nextOrder,
        restaurantId,
        categoryId,
        isActive: true,
      },
    });

    // Create options if provided
    if (options && Array.isArray(options) && options.length > 0) {
      for (const optionGroup of options) {
        const createdOptionGroup = await prisma.menuItemOption.create({
          data: {
            menuItemId: newMenuItem.id,
            name: optionGroup.name,
            description: optionGroup.description || "",
            type: optionGroup.type || "single_choice",
            requirement: optionGroup.requirement || "optional",
          },
        });

        // Create option choices if provided
        if (optionGroup.options && Array.isArray(optionGroup.options)) {
          for (const choice of optionGroup.options) {
            await prisma.menuItemOptionChoice.create({
              data: {
                optionId: createdOptionGroup.id,
                name: choice.name,
                description: choice.description || "",
                pricingType: choice.pricingType || "base_price",
                price: parseFloat(choice.price || 0),
                isDefault: choice.isDefault || false,
                isAvailable: choice.isAvailable !== false,
              },
            });
          }
        }
      }
    }

    // Fetch the created menu item with options for response
    const menuItemWithOptions = await prisma.menuItem.findUnique({
      where: { id: newMenuItem.id },
      include: {
        options: {
          include: {
            choices: true,
          },
        },
      },
    });

    // Transform to frontend format
    const responseData = {
      ...menuItemWithOptions,
      options: menuItemWithOptions.options.map((option) => ({
        id: option.id,
        name: option.name,
        description: option.description,
        type: option.type,
        requirement: option.requirement,
        options: option.choices.map((choice) => ({
          id: choice.id,
          name: choice.name,
          description: choice.description,
          pricingType: choice.pricingType,
          price: parseFloat(choice.price), // Convert Decimal to number
          isDefault: Boolean(choice.isDefault), // Ensure boolean
          isAvailable: Boolean(choice.isAvailable), // Ensure boolean
        })),
      })),
    };

    res.status(201).json({
      success: true,
      message: "Menu item created successfully",
      data: responseData,
    });
  })
);

// Update menu item - now requires categoryId in URL
router.put(
  "/:restaurantId/categories/:categoryId/items/:itemId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_menu"),
  [
    body("name").optional().trim().isLength({ min: 1 }),
    body("description").optional().trim(),
    body("price").optional().isFloat({ min: 0 }),
    body("categoryId").optional().trim().isLength({ min: 1 }),
    body("preparationTime").optional().isInt({ min: 1 }),
    body("isVegetarian").optional().isBoolean(),
    body("isVegan").optional().isBoolean(),
    body("isGlutenFree").optional().isBoolean(),
    body("isSpicy").optional().isBoolean(),
    body("isAvailable").optional().isBoolean(),
    body("options").optional().isArray(),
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

    const { restaurantId, categoryId, itemId } = req.params;

    // Check if menu item exists in the specified category
    const existingItem = await prisma.menuItem.findFirst({
      where: {
        id: itemId,
        restaurantId,
        categoryId,
      },
    });

    if (!existingItem) {
      return res.status(404).json({
        success: false,
        message: "Menu item not found in this category",
      });
    }

    const updateData = { ...req.body };

    console.log("📝 Updating menu item with data:", updateData);

    // If updating price, also update basePrice
    if (req.body.price) {
      updateData.price = parseFloat(req.body.price);
      updateData.basePrice = parseFloat(req.body.price);
    }

    // Remove fields that need special handling
    delete updateData.categoryId;
    const options = updateData.options;
    delete updateData.options;

    // Update the menu item basic fields
    const updatedItem = await prisma.menuItem.update({
      where: { id: itemId },
      data: updateData,
    });

    // Handle options update if provided
    if (options !== undefined) {
      // Delete existing options and choices
      await prisma.menuItemOptionChoice.deleteMany({
        where: {
          option: {
            menuItemId: itemId,
          },
        },
      });

      await prisma.menuItemOption.deleteMany({
        where: {
          menuItemId: itemId,
        },
      });

      // Create new options if provided
      if (Array.isArray(options) && options.length > 0) {
        for (const optionGroup of options) {
          const createdOptionGroup = await prisma.menuItemOption.create({
            data: {
              menuItemId: itemId,
              name: optionGroup.name,
              description: optionGroup.description || "",
              type: optionGroup.type || "single_choice",
              requirement: optionGroup.requirement || "optional",
            },
          });

          // Create option choices if provided
          if (optionGroup.options && Array.isArray(optionGroup.options)) {
            for (const choice of optionGroup.options) {
              await prisma.menuItemOptionChoice.create({
                data: {
                  optionId: createdOptionGroup.id,
                  name: choice.name,
                  description: choice.description || "",
                  pricingType: choice.pricingType || "base_price",
                  price: parseFloat(choice.price || 0),
                  isDefault: choice.isDefault || false,
                  isAvailable: choice.isAvailable !== false,
                },
              });
            }
          }
        }
      }
    }

    // Fetch the updated menu item with options for response
    const menuItemWithOptions = await prisma.menuItem.findUnique({
      where: { id: itemId },
      include: {
        category: true,
        options: {
          include: {
            choices: true,
          },
        },
      },
    });

    // Transform to frontend format
    const responseData = {
      ...menuItemWithOptions,
      categoryName: menuItemWithOptions.category.name,
      options: menuItemWithOptions.options.map((option) => ({
        id: option.id,
        name: option.name,
        description: option.description,
        type: option.type,
        requirement: option.requirement,
        options: option.choices.map((choice) => ({
          id: choice.id,
          name: choice.name,
          description: choice.description,
          pricingType: choice.pricingType,
          price: parseFloat(choice.price), // Convert Decimal to number
          isDefault: Boolean(choice.isDefault), // Ensure boolean
          isAvailable: Boolean(choice.isAvailable), // Ensure boolean
        })),
      })),
    };

    res.json({
      success: true,
      message: "Menu item updated successfully",
      data: responseData,
    });
  })
);

// Delete menu item - now requires categoryId in URL
router.delete(
  "/:restaurantId/categories/:categoryId/items/:itemId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_menu"),
  asyncHandler(async (req, res) => {
    const { restaurantId, categoryId, itemId } = req.params;

    // Check if menu item exists in the specified category
    const existingItem = await prisma.menuItem.findFirst({
      where: {
        id: itemId,
        restaurantId,
        categoryId,
      },
    });

    if (!existingItem) {
      return res.status(404).json({
        success: false,
        message: "Menu item not found in this category",
      });
    }

    // Delete the menu item
    await prisma.menuItem.delete({
      where: { id: itemId },
    });

    res.json({
      success: true,
      message: "Menu item deleted successfully",
    });
  })
);

// Bulk update menu items order
router.patch(
  "/:restaurantId/items/reorder",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_menu"),
  [
    body("items").isArray().notEmpty(),
    body("items.*.id").trim().isLength({ min: 1 }),
    body("items.*.order").isInt({ min: 0 }),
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

    const { items } = req.body;

    // Use Prisma transaction for atomic updates
    await prisma.$transaction(
      items.map((item) =>
        prisma.menuItem.update({
          where: { id: item.id },
          data: { order: item.order },
        })
      )
    );

    res.json({
      success: true,
      message: "Menu items reordered successfully",
    });
  })
);

// Toggle menu item availability
router.patch(
  "/:restaurantId/items/:itemId/availability",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_menu"),
  [body("isAvailable").isBoolean()],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const { itemId } = req.params;
    const { isAvailable } = req.body;

    const updatedItem = await prisma.menuItem.update({
      where: { id: itemId },
      data: { isAvailable },
    });

    res.json({
      success: true,
      message: `Menu item ${isAvailable ? "enabled" : "disabled"} successfully`,
      data: updatedItem,
    });
  })
);

// Batch update menu items order within a category
router.patch(
  "/:restaurantId/categories/:categoryId/items/reorder",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_menu"),
  asyncHandler(async (req, res) => {
    const { restaurantId, categoryId } = req.params;
    const { menuItems } = req.body;

    console.log(
      `🔄 Reordering menu items in category ${categoryId}:`,
      menuItems
    );
    console.log(`🔄 Restaurant ID: ${restaurantId}`);
    console.log(`🔄 Category ID: ${categoryId}`);

    if (!Array.isArray(menuItems)) {
      return res.status(400).json({
        success: false,
        message: "Menu items array is required",
      });
    }

    if (menuItems.length === 0) {
      return res.json({
        success: true,
        message: "No menu items to reorder",
      });
    }

    // Validate that all items have required fields
    for (const item of menuItems) {
      if (!item.id || typeof item.order !== "number") {
        console.error(`❌ Invalid item:`, item);
        return res.status(400).json({
          success: false,
          message: "Each menu item must have 'id' and 'order' fields",
          invalidItem: item,
        });
      }
    }

    // Check if category exists
    const category = await prisma.category.findFirst({
      where: {
        id: categoryId,
        restaurantId,
      },
    });

    if (!category) {
      console.error(
        `❌ Category ${categoryId} not found in restaurant ${restaurantId}`
      );
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    console.log(`✅ Category ${categoryId} exists: ${category.name}`);

    try {
      // First, verify that all menu items exist in this category
      const existingItems = [];
      for (const { id, order } of menuItems) {
        const item = await prisma.menuItem.findFirst({
          where: {
            id,
            restaurantId,
            categoryId,
          },
        });

        if (!item) {
          console.error(
            `❌ Menu item ${id} not found in category ${categoryId}`
          );
          return res.status(404).json({
            success: false,
            message: `Menu item ${id} not found in category ${categoryId}`,
          });
        }

        existingItems.push({ id, order, currentData: item });
        console.log(
          `✅ Found menu item ${id}: ${item.name} (current order: ${item.order})`
        );
      }

      // Now update all items using Prisma transaction
      await prisma.$transaction(
        existingItems.map(({ id, order }) => {
          console.log(`📝 Updating item ${id} to order ${order}`);
          return prisma.menuItem.update({
            where: { id },
            data: { order },
          });
        })
      );

      console.log(
        `✅ Successfully reordered ${menuItems.length} menu items in category ${categoryId}`
      );

      res.json({
        success: true,
        message: "Menu items reordered successfully",
        updated: menuItems.length,
      });
    } catch (error) {
      console.error("Error reordering menu items:", error);
      res.status(500).json({
        success: false,
        message: "Failed to reorder menu items",
        error: error.message,
      });
    }
  })
);

// Batch move menu items between categories
router.patch(
  "/:restaurantId/items/move",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_menu"),
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;
    const { moves } = req.body;

    if (!Array.isArray(moves)) {
      return res.status(400).json({
        success: false,
        message: "Moves array is required",
      });
    }

    try {
      // Process each move operation using Prisma transaction
      await prisma.$transaction(async (tx) => {
        for (const move of moves) {
          const { itemId, fromCategoryId, toCategoryId, order } = move;

          // Get the menu item from source category
          const sourceItem = await tx.menuItem.findFirst({
            where: {
              id: itemId,
              restaurantId,
              categoryId: fromCategoryId,
            },
          });

          if (!sourceItem) {
            continue; // Skip if item doesn't exist
          }

          // Update the item to move it to the new category with new order
          await tx.menuItem.update({
            where: { id: itemId },
            data: {
              categoryId: toCategoryId,
              order: order,
            },
          });
        }
      });

      res.json({
        success: true,
        message: "Menu items moved successfully",
      });
    } catch (error) {
      console.error("Error moving menu items:", error);
      res.status(500).json({
        success: false,
        message: "Failed to move menu items",
        error: error.message,
      });
    }
  })
);

// DEBUG ENDPOINT - Get menu items with order info for debugging
router.get(
  "/:restaurantId/debug/items-order",
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;

    try {
      const categories = await prisma.category.findMany({
        where: { restaurantId },
        include: {
          menuItems: {
            orderBy: { order: "asc" },
            select: {
              id: true,
              name: true,
              order: true,
              categoryId: true,
            },
          },
        },
        orderBy: { order: "asc" },
      });

      const debugInfo = categories.map((category) => ({
        categoryId: category.id,
        categoryName: category.name,
        categoryOrder: category.order,
        itemCount: category.menuItems.length,
        items: category.menuItems,
      }));

      res.json({
        success: true,
        restaurantId,
        categories: debugInfo,
      });
    } catch (error) {
      console.error("Error getting debug info:", error);
      res.status(500).json({
        success: false,
        message: "Failed to get debug info",
        error: error.message,
      });
    }
  })
);

export default router;
