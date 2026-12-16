import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import authRoutes from './modules/auth/auth.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import sellerRoutes from './modules/seller/seller.routes.js';
import customerRoutes from './modules/customer/customer.routes.js';
import deliveryRoutes from './modules/delivery/delivery.routes.js';
import supportRoutes from './modules/support/support.routes.js';
import marketplaceRoutes from './modules/marketplace/marketplace.routes.js';
import deliveryRoutes from './modules/delivery/delivery.routes.js';
import supportRoutes from './modules/support/support.routes.js';
import { getDBStatus } from './config/database.js';
import { notFoundHandler, errorHandler } from './middleware/error.middleware.js';
import { requestIdMiddleware } from './middleware/requestId.middleware.js';
import { createCorsOriginValidator } from './config/cors.js';
import { successResponse } from './utils/response.js';

const app = express();

// Security middleware
app.use(helmet());
app.use(requestIdMiddleware);

// CORS configuration
app.use(
  cors({
    origin: createCorsOriginValidator(),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health Check Endpoint
app.get('/api/v1/health', (req, res) => {
  const dbStatus = getDBStatus();
  const isDbHealthy = dbStatus.status === 'connected';

  return successResponse(res, {
    statusCode: isDbHealthy ? 200 : 503,
    message: isDbHealthy
      ? 'FreshFruit Market Backend API is operational'
      : 'FreshFruit Market Backend API is running but database is not connected',
    data: {
      service: 'freshfruit-market-api',
      version: '1.0.0',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      database: dbStatus,
    },
  });
});

// API Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/seller', sellerRoutes);
app.use('/api/v1/customer', customerRoutes);
app.use('/api/v1/delivery', deliveryRoutes);
app.use('/api/v1/support', supportRoutes);
app.use('/api/v1/delivery', deliveryRoutes);
app.use('/api/v1/support', supportRoutes);
app.use('/api/v1', marketplaceRoutes);

// Error handling middleware
app.use(notFoundHandler);
app.use(errorHandler);

export default app;

