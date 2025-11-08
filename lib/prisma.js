import { PrismaClient } from '@prisma/client';

// Global variable to store the Prisma client instance
let prisma;

// Create a new Prisma client instance or reuse existing one
if (process.env.NODE_ENV === 'production') {
  prisma = new PrismaClient({
    log: ['error'],
    errorFormat: 'minimal',
  });
} else {
  // In development, use a global variable to preserve the instance
  // across hot reloads in development
  if (!global.__prisma) {
    global.__prisma = new PrismaClient({
      log: process.env.DEBUG_QUERIES === 'true' 
        ? ['query', 'info', 'warn', 'error'] 
        : ['warn', 'error'], // Less verbose logging by default
      errorFormat: 'pretty',
    });
  }
  prisma = global.__prisma;
}

// Helper function to handle Prisma errors
export const handlePrismaError = (error) => {
  console.error('Prisma Error:', error);
  
  if (error.code === 'P2002') {
    return { message: 'A record with this information already exists', status: 409 };
  }
  if (error.code === 'P2025') {
    return { message: 'Record not found', status: 404 };
  }
  if (error.code === 'P2003') {
    return { message: 'Foreign key constraint failed', status: 400 };
  }
  
  return { message: 'Database error occurred', status: 500 };
};

// Graceful shutdown
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});

process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

export default prisma;
