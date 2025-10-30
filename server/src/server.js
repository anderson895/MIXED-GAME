import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import helmet from 'helmet';
// import rateLimit from 'express-rate-limit'; // Disabled to prevent 429 errors
import cookieParser from 'cookie-parser';
import session from 'express-session';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { body, validationResult } from 'express-validator';
// import slowDown from 'express-slow-down'; // Disabled to prevent 429 errors
import mongoSanitize from 'express-mongo-sanitize';
import xss from 'xss';

import { initializeSocket } from './socket/index.js';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import gameRoutes from './routes/games.js';
import matchRoutes from './routes/matches.js';
import adminRoutes from './routes/admin.js';
import triviaRoutes from './routes/trivia.js';
import aiRoutes from './routes/ai.js';
import chatRoutes from './routes/chat.js';

import { errorHandler } from './middleware/errorHandler.js';
import { logger } from './utils/logger.js';
import morgan from 'morgan';


dotenv.config();

const app = express();
const server = createServer(app);

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error']
});

const PORT = process.env.PORT || 5000;

// Rate limiters disabled to prevent 429 errors during development/testing
// const generalLimiter = rateLimit({
//   windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
//   max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
//   message: {
//     error: 'Too many requests from this IP, please try again later.',
//     retryAfter: Math.ceil(15 * 60 * 1000 / 1000)
//   },
//   standardHeaders: true,
//   legacyHeaders: false,
//   skip: (req) => {
//     return req.path === '/health' || req.path === '/socket-health';
//   }
// });

// const speedLimiter = slowDown({
//   windowMs: 15 * 60 * 1000,
//   delayAfter: 50,
//   delayMs: 500
// });
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "ws:", "wss:"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false
}));

app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev', {
  skip: (req) => req.path === '/health' || req.path === '/socket-health'
}));

app.use(mongoSanitize());
app.use(cookieParser());
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000,
    sameSite: 'strict'
  },
  name: 'sari-laro-session',
  rolling: true
}));
app.use(cors({
  origin: (origin, callback) => {
    const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173").split(',');
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset']
}));

// Rate limiters disabled to prevent 429 errors
// app.use(speedLimiter);
// app.use(generalLimiter);
app.use(express.json({ 
  limit: '10mb',
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ 
  extended: true, 
  limit: '10mb',
  parameterLimit: 1000
}));
app.use((req, res, next) => {
  const startTime = Date.now();
  
  req.requestId = Math.random().toString(36).substr(2, 9);
  
  logger.info(`[${req.requestId}] ${req.method} ${req.path} - ${req.ip} - ${req.get('User-Agent') || 'Unknown'}`);
  
  const originalEnd = res.end;
  res.end = function(...args) {
    const duration = Date.now() - startTime;
    logger.info(`[${req.requestId}] ${req.method} ${req.path} - ${res.statusCode} - ${duration}ms`);
    originalEnd.apply(this, args);
  };
  
  next();
});

const io = initializeSocket(server);

app.get('/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    
    const healthData = {
    status: 'OK', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      version: process.env.npm_package_version || '1.0.0',
      memory: {
        used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
        external: Math.round(process.memoryUsage().external / 1024 / 1024)
      },
      socket: {
    connectedClients: io.engine.clientsCount,
        socketConnections: io.sockets.sockets.size,
        transport: io.engine.clientsCount > 0 ? 'active' : 'idle'
      },
      database: {
        status: 'connected',
        provider: 'sqlite'
      }
    };
    
    res.json(healthData);
  } catch (error) {
    logger.error('Health check failed:', error);
    res.status(503).json({
      status: 'ERROR',
      timestamp: new Date().toISOString(),
      error: 'Database connection failed',
      uptime: process.uptime()
    });
  }
});

app.get('/socket-health', (req, res) => {
  const rooms = Array.from(io.sockets.adapter.rooms.keys());
  const gameRooms = rooms.filter(room => room.startsWith('game-') || room.startsWith('match-'));
  
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    connectedClients: io.engine.clientsCount,
    socketConnections: io.sockets.sockets.size,
    activeRooms: rooms.length,
    gameRooms: gameRooms.length,
    transport: {
      websocket: io.engine.clientsCount,
      polling: 0
    }
  });
});
app.get('/ready', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ready', timestamp: new Date().toISOString() });
  } catch (error) {
    res.status(503).json({ status: 'not ready', error: error.message });
  }
});

app.get('/live', (req, res) => {
  res.json({ status: 'alive', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/games', gameRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/trivia', triviaRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/chat', chatRoutes);
app.use(errorHandler);
app.use('*', (req, res) => {
  res.status(404).json({ 
    error: 'Route not found',
    message: `The requested endpoint ${req.method} ${req.originalUrl} does not exist`,
    path: req.originalUrl,
    timestamp: new Date().toISOString(),
    requestId: req.requestId
  });
});

const gracefulShutdown = async (signal) => {
  logger.info(`${signal} received, starting graceful shutdown...`);
  
  try {
    server.close(async () => {
      logger.info('HTTP server closed');
      
      io.close(() => {
        logger.info('Socket.IO server closed');
      });
      
  await prisma.$disconnect();
      logger.info('Database connection closed');
      
      process.exit(0);
    });
    
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 30000);
    
  } catch (error) {
    logger.error('Error during graceful shutdown:', error);
    process.exit(1);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown('UNHANDLED_REJECTION');
});
const startServer = async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    logger.info('✅ Database connection established');
    
server.listen(PORT, () => {
  logger.info(`🚀 Sari-Saring Laro server running on port ${PORT}`);
  logger.info(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
      logger.info(`🔒 Security: ${process.env.NODE_ENV === 'production' ? 'Production mode' : 'Development mode'}`);
      logger.info(`🌐 CORS Origin: ${process.env.CORS_ORIGIN || 'http://localhost:5173'}`);
      logger.info(`📈 Rate Limiting: DISABLED (to prevent 429 errors)`);
    });
    
  } catch (error) {
    logger.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

export { app, io, prisma };

