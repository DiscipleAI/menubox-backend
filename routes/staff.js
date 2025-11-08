import express from "express";
import prisma from "../lib/prisma.js";
import { body, validationResult } from "express-validator";
import {
  authMiddleware,
  permissionMiddleware,
  restaurantMiddleware,
} from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import bcrypt from "bcryptjs";

const router = express.Router();

// Get all staff members for a restaurant
router.get(
  "/:restaurantId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_staff"),
  asyncHandler(async (req, res) => {
    const { restaurantId } = req.params;

    // Get all staff members for the restaurant (excluding admin role)
    const staff = await prisma.user.findMany({
      where: {
        restaurantId,
        role: {
          in: ["MANAGER", "CASHIER", "KITCHEN_STAFF", "STAFF"],
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        permissions: true,
        createdAt: true,
        updatedAt: true,
        // Exclude password and other sensitive fields
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    res.json({
      success: true,
      data: staff.map((user) => ({
        ...user,
        uid: `user_${Date.now()}_${Math.random()
          .toString(36)
          .substring(2, 11)}`, // Generate custom UID format
      })),
    });
  })
);

// Create a new staff member
router.post(
  "/:restaurantId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_staff"),
  [
    body("email").isEmail().normalizeEmail(),
    body("password").isLength({ min: 6 }),
    body("name").trim().isLength({ min: 1 }),
    body("role").isIn(["MANAGER", "CASHIER", "KITCHEN_STAFF", "STAFF"]),
    body("phone").optional().trim(),
    body("permissions").optional().isArray(),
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
    const { email, password, name, role, phone, permissions = [] } = req.body;

    // Check if user with this email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User with this email already exists",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create new staff member
    const newStaff = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        uid: `user_${Date.now()}_${Math.random()
          .toString(36)
          .substring(2, 11)}`, // Generate unique ID
        name,
        role,
        restaurantId,
        permissions,
        ...(phone && { phone }), // Add phone if provided
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        permissions: true,
        createdAt: true,
        // Exclude password
      },
    });

    // Return created staff member
    res.status(201).json({
      success: true,
      message: "Staff member created successfully",
      data: {
        ...newStaff,
        uid: `user_${Date.now()}_${Math.random()
          .toString(36)
          .substring(2, 11)}`, // Generate custom UID format
      },
    });
  })
);

// Update a staff member
router.put(
  "/:restaurantId/:staffId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_staff"),
  [
    body("email").optional().isEmail().normalizeEmail(),
    body("name").optional().trim().isLength({ min: 1 }),
    body("role")
      .optional()
      .isIn(["MANAGER", "CASHIER", "KITCHEN_STAFF", "STAFF"]),
    body("phone").optional().trim(),
    body("permissions").optional().isArray(),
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

    const { restaurantId, staffId } = req.params;
    const updateData = req.body;

    // Check if staff member exists and belongs to the restaurant
    const existingStaff = await prisma.user.findFirst({
      where: {
        id: staffId,
        restaurantId,
      },
    });

    if (!existingStaff) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found",
      });
    }

    // If email is being updated, check if it's already taken
    if (updateData.email && updateData.email !== existingStaff.email) {
      const emailExists = await prisma.user.findUnique({
        where: { email: updateData.email },
      });

      if (emailExists) {
        return res.status(400).json({
          success: false,
          message: "Email already exists",
        });
      }
    }

    // Update staff member
    const updatedStaff = await prisma.user.update({
      where: { id: staffId },
      data: {
        ...updateData,
        updatedAt: new Date(),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        permissions: true,
        createdAt: true,
        updatedAt: true,
        // Exclude password
      },
    });

    res.json({
      success: true,
      message: "Staff member updated successfully",
      data: {
        ...updatedStaff,
        uid: `user_${Date.now()}_${Math.random()
          .toString(36)
          .substring(2, 11)}`, // Generate custom UID format
      },
    });
  })
);

// Delete a staff member
router.delete(
  "/:restaurantId/:staffId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_staff"),
  asyncHandler(async (req, res) => {
    const { restaurantId, staffId } = req.params;

    // Check if staff member exists and belongs to the restaurant
    const staffMember = await prisma.user.findFirst({
      where: {
        id: staffId,
        restaurantId,
      },
    });

    if (!staffMember) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found",
      });
    }

    // Don't allow deleting admin users
    if (staffMember.role === "ADMIN") {
      return res.status(400).json({
        success: false,
        message: "Cannot delete admin users",
      });
    }

    // Delete staff member
    await prisma.user.delete({
      where: { id: staffId },
    });

    res.json({
      success: true,
      message: "Staff member deleted successfully",
    });
  })
);

// Get staff member by ID
router.get(
  "/:restaurantId/member/:staffId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("view_staff"),
  asyncHandler(async (req, res) => {
    const { restaurantId, staffId } = req.params;

    // Get staff member
    const staffMember = await prisma.user.findFirst({
      where: {
        id: staffId,
        restaurantId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        permissions: true,
        createdAt: true,
        updatedAt: true,
        // Exclude password
      },
    });

    if (!staffMember) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found",
      });
    }

    res.json({
      success: true,
      data: {
        ...staffMember,
        uid: `user_${Date.now()}_${Math.random()
          .toString(36)
          .substring(2, 11)}`, // Generate custom UID format
      },
    });
  })
);

export default router;
