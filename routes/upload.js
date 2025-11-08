import express from "express";
import multer from "multer";
import {
  logoStorage,
  menuItemStorage,
  deleteFromCloudinary,
  getOptimizedImageUrl,
} from "../config/cloudinary.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import {
  restaurantMiddleware,
  authMiddleware,
  permissionMiddleware,
} from "../middleware/auth.js";

const router = express.Router();

// Configure multer with Cloudinary storage for logos
const uploadLogo = multer({
  storage: logoStorage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          "Invalid file type. Only JPEG, PNG, and WebP images are allowed."
        ),
        false
      );
    }
  },
});

// Configure multer with Cloudinary storage for menu items
const uploadMenuItem = multer({
  storage: menuItemStorage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          "Invalid file type. Only JPEG, PNG, and WebP images are allowed."
        ),
        false
      );
    }
  },
});

// Helper function to format Cloudinary response
const formatCloudinaryResponse = (cloudinaryFile) => {
  // Cloudinary with multer-storage-cloudinary stores data differently
  console.log(
    "🔍 Cloudinary file structure:",
    JSON.stringify(cloudinaryFile, null, 2)
  );

  return {
    url: cloudinaryFile.path || cloudinaryFile.secure_url || cloudinaryFile.url,
    path: cloudinaryFile.filename || cloudinaryFile.public_id,
    name:
      cloudinaryFile.originalname ||
      cloudinaryFile.original_filename ||
      "uploaded_image",
    size: cloudinaryFile.size || cloudinaryFile.bytes,
    type:
      cloudinaryFile.format || cloudinaryFile.mimetype?.split("/")[1] || "webp",
    width: cloudinaryFile.width,
    height: cloudinaryFile.height,
  };
};

// Upload restaurant logo
router.post(
  "/logo/:restaurantId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_settings"),
  uploadLogo.single("logo"),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    console.log("🔍 Raw Cloudinary file object:", req.file);
    console.log("🔍 Available properties:", Object.keys(req.file));

    // Cloudinary automatically handles the upload and transformations
    const uploadResult = formatCloudinaryResponse(req.file);

    console.log("📤 Formatted upload result:", uploadResult);

    res.json({
      success: true,
      message: "Logo uploaded successfully to Cloudinary",
      data: uploadResult,
    });
  })
);

// Upload menu item image
router.post(
  "/menu-item/:restaurantId",
  authMiddleware,
  restaurantMiddleware,
  permissionMiddleware("manage_menu"),
  uploadMenuItem.single("image"),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    console.log("🔍 Raw Cloudinary menu item file object:", req.file);
    console.log("🔍 Available properties:", Object.keys(req.file));

    // Cloudinary automatically handles the upload and transformations
    const uploadResult = formatCloudinaryResponse(req.file);

    console.log("📤 Formatted menu item upload result:", uploadResult);

    res.json({
      success: true,
      message: "Menu item image uploaded successfully to Cloudinary",
      data: uploadResult,
    });
  })
);

// Delete file from Cloudinary
router.delete(
  "/file",
  authMiddleware,
  restaurantMiddleware,
  asyncHandler(async (req, res) => {
    const { filePath } = req.body;

    if (!filePath) {
      return res.status(400).json({
        success: false,
        message: "File path (public_id) required",
      });
    }

    try {
      console.log(`🗑️ Attempting to delete from Cloudinary: ${filePath}`);

      // Delete from Cloudinary using public_id
      const result = await deleteFromCloudinary(filePath);

      // Set cache control headers to prevent caching of deleted images
      res.set({
        "Cache-Control": "no-cache, no-store, must-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      });

      res.json({
        success: true,
        message:
          result.result === "ok"
            ? "File deleted successfully from Cloudinary"
            : "File not found or already deleted",
        deleted: result.result === "ok",
        filePath: filePath,
        cloudinaryResult: result,
      });
    } catch (error) {
      console.error("❌ Error deleting file from Cloudinary:", error);

      // Set cache control headers even for errors
      res.set({
        "Cache-Control": "no-cache, no-store, must-revalidate",
        Pragma: "no-cache",
        Expires: "0",
      });

      // Return success even if file doesn't exist to avoid blocking UI
      res.json({
        success: true,
        message: "File deletion completed (may not have existed)",
        deleted: false,
        filePath: filePath,
      });
    }
  })
);

export default router;
