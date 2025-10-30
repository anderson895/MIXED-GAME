import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import { prisma } from '../server.js';
import { authenticateToken } from '../middleware/auth.js';
import { logger } from '../utils/logger.js';
import admin from 'firebase-admin';

const router = express.Router();

// Initialize Firebase Admin if credentials are provided
let firebaseAdminInitialized = false;
try {
  if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PRIVATE_KEY && process.env.FIREBASE_CLIENT_EMAIL) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      }),
    });
    firebaseAdminInitialized = true;
    logger.info('Firebase Admin initialized successfully');
  } else {
    logger.warn('Firebase Admin credentials not provided. OAuth features will be limited.');
  }
} catch (error) {
  logger.warn('Firebase Admin initialization failed:', error.message);
}

// Register
router.post('/register', [
  body('email').isEmail().normalizeEmail(),
  body('username').isLength({ min: 3, max: 20 }).matches(/^[a-zA-Z0-9_]+$/),
  body('password').isLength({ min: 6 }),
  body('firstName').optional().isLength({ min: 1, max: 50 }),
  body('lastName').optional().isLength({ min: 1, max: 50 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { email, username, password, firstName, lastName } = req.body;

    // Check if user already exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { username }
        ]
      }
    });

    if (existingUser) {
      return res.status(400).json({
        error: 'User already exists',
        message: existingUser.email === email ? 'Email already registered' : 'Username already taken'
      });
    }

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        username,
        password: hashedPassword,
        firstName,
        lastName
      },
      select: {
        id: true,
        email: true,
        username: true,
        firstName: true,
        lastName: true,
        avatar: true,
        isActive: true,
        isAdmin: true,
        isFamilyMode: true,
        xp: true,
        level: true,
        createdAt: true
      }
    });

    // Generate tokens
    const accessToken = jwt.sign(
      { userId: user.id },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1h' }
    );

    const refreshToken = jwt.sign(
      { userId: user.id },
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
    );

    // Store refresh token
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
      }
    });

    logger.info(`New user registered: ${user.username} (${user.email})`);

    res.status(201).json({
      message: 'User registered successfully',
      user,
      tokens: {
        accessToken,
        refreshToken
      }
    });

  } catch (error) {
    logger.error('Registration error:', error);
    res.status(500).json({
      error: 'Registration failed',
      message: 'An error occurred during registration'
    });
  }
});

// Login
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { email, password } = req.body;

    // Find user
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user || !user.isActive) {
      return res.status(401).json({
        error: 'Invalid credentials',
        message: 'Email or password is incorrect'
      });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({
        error: 'Invalid credentials',
        message: 'Email or password is incorrect'
      });
    }

    // Generate tokens
    const accessToken = jwt.sign(
      { userId: user.id },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1h' }
    );

    const refreshToken = jwt.sign(
      { userId: user.id },
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
    );

    // Store refresh token
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
      }
    });

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    // Store user data in session
    req.session.userId = user.id;
    req.session.user = userWithoutPassword;

    logger.info(`User logged in: ${user.username} (${user.email})`);

    res.json({
      message: 'Login successful',
      user: userWithoutPassword,
      tokens: {
        accessToken,
        refreshToken
      }
    });

  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({
      error: 'Login failed',
      message: 'An error occurred during login'
    });
  }
});

// Refresh token
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(401).json({
        error: 'Refresh token required',
        message: 'No refresh token provided'
      });
    }

    // Verify refresh token
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

    // Check if token exists in database
    const storedToken = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: true }
    });

    if (!storedToken || !storedToken.user.isActive) {
      return res.status(401).json({
        error: 'Invalid refresh token',
        message: 'Refresh token is invalid or expired'
      });
    }

    // Generate new access token
    const accessToken = jwt.sign(
      { userId: decoded.userId },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1h' }
    );

    res.json({
      message: 'Token refreshed successfully',
      accessToken
    });

  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: 'Refresh token expired',
        message: 'Please login again'
      });
    }

    logger.error('Token refresh error:', error);
    res.status(401).json({
      error: 'Token refresh failed',
      message: 'Invalid refresh token'
    });
  }
});

// Logout
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      // Remove refresh token from database
      await prisma.refreshToken.deleteMany({
        where: {
          userId: req.user.id,
          token: refreshToken
        }
      });
    }

    // Clear cookies
    res.clearCookie('authToken');
    res.clearCookie('refreshToken');
    
    // Clear session
    req.session.destroy((err) => {
      if (err) {
        logger.error('Session destruction error:', err);
      }
    });

    logger.info(`User logged out: ${req.user.username}`);

    res.json({
      message: 'Logout successful'
    });

  } catch (error) {
    logger.error('Logout error:', error);
    res.status(500).json({
      error: 'Logout failed',
      message: 'An error occurred during logout'
    });
  }
});

// Get current user
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        username: true,
        firstName: true,
        lastName: true,
        avatar: true,
        isActive: true,
        isAdmin: true,
        isFamilyMode: true,
        xp: true,
        level: true,
        totalGamesPlayed: true,
        totalWins: true,
        totalLosses: true,
        createdAt: true,
        updatedAt: true
      }
    });

    res.json({ user });

  } catch (error) {
    logger.error('Get user error:', error);
    res.status(500).json({
      error: 'Failed to get user',
      message: 'An error occurred while fetching user data'
    });
  }
});

// Google OAuth
router.post('/google', async (req, res) => {
  try {
    const { idToken, email, displayName, photoURL } = req.body;

    if (!idToken) {
      return res.status(400).json({
        error: 'Invalid request',
        message: 'ID token is required'
      });
    }

    // Verify Firebase ID token if admin is initialized, otherwise skip verification
    let decodedToken = null;
    if (firebaseAdminInitialized) {
      try {
        decodedToken = await admin.auth().verifyIdToken(idToken);
      } catch (error) {
        logger.error('Firebase token verification error:', error);
        return res.status(401).json({
          error: 'Invalid token',
          message: 'Failed to verify Google authentication token'
        });
      }
    } else {
      // If Firebase Admin is not set up, create a user directly from the provided data
      logger.warn('Firebase Admin not configured, accepting OAuth without verification (not recommended for production)');
    }

    // Check if user exists
    let user = await prisma.user.findUnique({
      where: { email: decodedToken?.email || email }
    });

    if (user) {
      // User exists, log them in
      const { password: _, ...userWithoutPassword } = user;

      // Generate tokens
      const accessToken = jwt.sign(
        { userId: user.id },
        process.env.JWT_ACCESS_SECRET,
        { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1h' }
      );

      const refreshToken = jwt.sign(
        { userId: user.id },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
      );

      // Store refresh token
      await prisma.refreshToken.create({
        data: {
          userId: user.id,
          token: refreshToken,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        }
      });

      logger.info(`User logged in with Google: ${user.username} (${user.email})`);

      return res.json({
        message: 'Login successful',
        user: userWithoutPassword,
        tokens: {
          accessToken,
          refreshToken
        }
      });
    } else {
      // New user, create account
      const username = displayName?.toLowerCase().replace(/\s+/g, '') || email.split('@')[0];
      const usernameBase = username.substring(0, 15); // Limit to 15 chars
      
      // Ensure unique username
      let uniqueUsername = usernameBase;
      let counter = 1;
      while (await prisma.user.findUnique({ where: { username: uniqueUsername } })) {
        uniqueUsername = `${usernameBase}${counter}`;
        counter++;
      }

      user = await prisma.user.create({
        data: {
          email: decodedToken?.email || email,
          username: uniqueUsername,
          firstName: displayName?.split(' ')[0] || '',
          lastName: displayName?.split(' ').slice(1).join(' ') || '',
          avatar: photoURL || '',
          password: '', // No password for OAuth users
        },
        select: {
          id: true,
          email: true,
          username: true,
          firstName: true,
          lastName: true,
          avatar: true,
          isActive: true,
          isAdmin: true,
          isFamilyMode: true,
          xp: true,
          level: true,
          createdAt: true
        }
      });

      // Generate tokens
      const accessToken = jwt.sign(
        { userId: user.id },
        process.env.JWT_ACCESS_SECRET,
        { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1h' }
      );

      const refreshToken = jwt.sign(
        { userId: user.id },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
      );

      // Store refresh token
      await prisma.refreshToken.create({
        data: {
          userId: user.id,
          token: refreshToken,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        }
      });

      logger.info(`New user registered with Google: ${user.username} (${user.email})`);

      return res.json({
        message: 'Registration successful',
        user,
        tokens: {
          accessToken,
          refreshToken
        }
      });
    }

  } catch (error) {
    logger.error('Google OAuth error:', error);
    res.status(500).json({
      error: 'Google authentication failed',
      message: 'An error occurred during Google authentication'
    });
  }
});

// Facebook OAuth
router.post('/facebook', async (req, res) => {
  try {
    const { idToken, email, displayName, firstName, lastName, photoURL } = req.body;

    if (!idToken) {
      return res.status(400).json({
        error: 'Invalid request',
        message: 'ID token is required'
      });
    }

    // Verify Firebase ID token if admin is initialized, otherwise skip verification
    let decodedToken = null;
    if (firebaseAdminInitialized) {
      try {
        decodedToken = await admin.auth().verifyIdToken(idToken);
      } catch (error) {
        logger.error('Firebase token verification error:', error);
        return res.status(401).json({
          error: 'Invalid token',
          message: 'Failed to verify Facebook authentication token'
        });
      }
    } else {
      // If Firebase Admin is not set up, create a user directly from the provided data
      logger.warn('Firebase Admin not configured, accepting OAuth without verification (not recommended for production)');
    }

    // Check if user exists
    let user = await prisma.user.findUnique({
      where: { email: decodedToken?.email || email }
    });

    if (user) {
      // User exists, log them in
      const { password: _, ...userWithoutPassword } = user;

      // Generate tokens
      const accessToken = jwt.sign(
        { userId: user.id },
        process.env.JWT_ACCESS_SECRET,
        { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1h' }
      );

      const refreshToken = jwt.sign(
        { userId: user.id },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
      );

      // Store refresh token
      await prisma.refreshToken.create({
        data: {
          userId: user.id,
          token: refreshToken,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        }
      });

      logger.info(`User logged in with Facebook: ${user.username} (${user.email})`);

      return res.json({
        message: 'Login successful',
        user: userWithoutPassword,
        tokens: {
          accessToken,
          refreshToken
        }
      });
    } else {
      // New user, create account
      const username = displayName?.toLowerCase().replace(/\s+/g, '') || email.split('@')[0];
      const usernameBase = username.substring(0, 15); // Limit to 15 chars
      
      // Ensure unique username
      let uniqueUsername = usernameBase;
      let counter = 1;
      while (await prisma.user.findUnique({ where: { username: uniqueUsername } })) {
        uniqueUsername = `${usernameBase}${counter}`;
        counter++;
      }

      user = await prisma.user.create({
        data: {
          email: decodedToken?.email || email,
          username: uniqueUsername,
          firstName: firstName || displayName?.split(' ')[0] || '',
          lastName: lastName || displayName?.split(' ').slice(1).join(' ') || '',
          avatar: photoURL || '',
          password: '', // No password for OAuth users
        },
        select: {
          id: true,
          email: true,
          username: true,
          firstName: true,
          lastName: true,
          avatar: true,
          isActive: true,
          isAdmin: true,
          isFamilyMode: true,
          xp: true,
          level: true,
          createdAt: true
        }
      });

      // Generate tokens
      const accessToken = jwt.sign(
        { userId: user.id },
        process.env.JWT_ACCESS_SECRET,
        { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1h' }
      );

      const refreshToken = jwt.sign(
        { userId: user.id },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
      );

      // Store refresh token
      await prisma.refreshToken.create({
        data: {
          userId: user.id,
          token: refreshToken,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        }
      });

      logger.info(`New user registered with Facebook: ${user.username} (${user.email})`);

      return res.json({
        message: 'Registration successful',
        user,
        tokens: {
          accessToken,
          refreshToken
        }
      });
    }

  } catch (error) {
    logger.error('Facebook OAuth error:', error);
    res.status(500).json({
      error: 'Facebook authentication failed',
      message: 'An error occurred during Facebook authentication'
    });
  }
});

export default router;
