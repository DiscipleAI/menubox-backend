import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from 'multer-storage-cloudinary';

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Storage configuration for restaurant logos
export const logoStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'menubox/restaurants/logos',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [
      {
        width: 800,
        height: 600,
        crop: 'limit',
        quality: 'auto:good',
        format: 'webp'
      }
    ],
    public_id: (req, file) => {
      const restaurantId = req.params.restaurantId;
      return `logo_${restaurantId}_${Date.now()}`;
    },
  },
});

// Storage configuration for menu item images
export const menuItemStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'menubox/restaurants/menu-items',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [
      {
        width: 400,
        height: 400,
        crop: 'fill',
        gravity: 'center',
        quality: 'auto:good',
        format: 'webp'
      }
    ],
    public_id: (req, file) => {
      const restaurantId = req.params.restaurantId;
      return `item_${restaurantId}_${Date.now()}`;
    },
  },
});

// Helper function to delete image from Cloudinary
export const deleteFromCloudinary = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    console.log('🗑️ Cloudinary delete result:', result);
    return result;
  } catch (error) {
    console.error('❌ Error deleting from Cloudinary:', error);
    throw error;
  }
};

// Helper function to get optimized image URL
export const getOptimizedImageUrl = (publicId, options = {}) => {
  const defaultOptions = {
    quality: 'auto:good',
    format: 'webp',
    ...options
  };
  
  return cloudinary.url(publicId, defaultOptions);
};

export default cloudinary;
