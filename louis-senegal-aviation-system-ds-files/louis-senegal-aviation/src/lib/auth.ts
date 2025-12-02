import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { NextRequest } from 'next/server';
import { query } from './database';
import { User } from '@/types';

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret-key-for-development';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'fallback-refresh-secret';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
const JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

export interface JWTPayload {
  userId: string;
  email: string;
  role: string;
  iat: number;
  exp: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

// Hash password
export async function hashPassword(password: string): Promise<string> {
  return await bcrypt.hash(password, 12);
}

// Verify password
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return await bcrypt.compare(password, hash);
}

// Generate JWT tokens
export function generateTokens(user: User): AuthTokens {
  const payload = {
    userId: user.id,
    email: user.email,
    role: user.role,
  };

  const accessToken = jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });

  const refreshToken = jwt.sign(payload, JWT_REFRESH_SECRET, {
    expiresIn: JWT_REFRESH_EXPIRES_IN,
  });

  return {
    accessToken,
    refreshToken,
    expiresIn: JWT_EXPIRES_IN,
  };
}

// Verify JWT token
export function verifyToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload;
  } catch (error) {
    console.error('Token verification failed:', error);
    return null;
  }
}

// Verify refresh token
export function verifyRefreshToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, JWT_REFRESH_SECRET) as JWTPayload;
  } catch (error) {
    console.error('Refresh token verification failed:', error);
    return null;
  }
}

// Extract token from request headers
export function extractTokenFromRequest(request: NextRequest): string | null {
  const authHeader = request.headers.get('Authorization');
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }
  
  return null;
}

// Get current user from request
export async function getCurrentUser(request: NextRequest): Promise<User | null> {
  try {
    const token = extractTokenFromRequest(request);
    
    if (!token) {
      return null;
    }

    const payload = verifyToken(token);
    
    if (!payload) {
      return null;
    }

    const result = await query(
      'SELECT id, email, first_name, last_name, role, company_name, phone, is_active, last_login, created_at, updated_at FROM users WHERE id = $1 AND is_active = true',
      [payload.userId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const user = result.rows[0];
    return {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      role: user.role,
      companyName: user.company_name,
      phone: user.phone,
      isActive: user.is_active,
      lastLogin: user.last_login,
      createdAt: user.created_at,
      updatedAt: user.updated_at,
    };
  } catch (error) {
    console.error('Error getting current user:', error);
    return null;
  }
}

// Authenticate user
export async function authenticateUser(email: string, password: string): Promise<User | null> {
  try {
    const result = await query(
      'SELECT id, email, password_hash, first_name, last_name, role, company_name, phone, is_active, last_login, created_at, updated_at FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const user = result.rows[0];

    if (!user.is_active) {
      throw new Error('Account is deactivated');
    }

    const isValidPassword = await verifyPassword(password, user.password_hash);

    if (!isValidPassword) {
      return null;
    }

    // Update last login
    await query(
      'UPDATE users SET last_login = NOW() WHERE id = $1',
      [user.id]
    );

    return {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      role: user.role,
      companyName: user.company_name,
      phone: user.phone,
      isActive: user.is_active,
      lastLogin: new Date(),
      createdAt: user.created_at,
      updatedAt: user.updated_at,
    };
  } catch (error) {
    console.error('Authentication error:', error);
    throw error;
  }
}

// Check user permissions
export function hasPermission(user: User, action: string, resource?: string): boolean {
  const permissions = {
    admin: ['*'], // All permissions
    operator: [
      'read:flights',
      'read:traffic',
      'read:pricing',
      'write:pricing',
      'read:analytics',
      'write:bookings',
      'read:notifications',
    ],
    viewer: [
      'read:flights',
      'read:traffic',
      'read:pricing',
      'read:analytics',
    ],
  };

  const userPermissions = permissions[user.role] || [];

  // Admin has all permissions
  if (userPermissions.includes('*')) {
    return true;
  }

  // Check specific permission
  const fullAction = resource ? `${action}:${resource}` : action;
  return userPermissions.includes(fullAction) || userPermissions.includes(`${action}:*`);
}

// Middleware for protecting routes
export function requireAuth(requiredRole?: string) {
  return async (request: NextRequest, handler: Function) => {
    const user = await getCurrentUser(request);

    if (!user) {
      return Response.json(
        { success: false, error: 'Authentication required' },
        { status: 401 }
      );
    }

    if (requiredRole && !hasRequiredRole(user, requiredRole)) {
      return Response.json(
        { success: false, error: 'Insufficient permissions' },
        { status: 403 }
      );
    }

    // Add user to request context
    (request as any).user = user;
    
    return handler(request);
  };
}

// Check if user has required role or higher
function hasRequiredRole(user: User, requiredRole: string): boolean {
  const roleHierarchy = ['viewer', 'operator', 'admin'];
  const userRoleIndex = roleHierarchy.indexOf(user.role);
  const requiredRoleIndex = roleHierarchy.indexOf(requiredRole);
  
  return userRoleIndex >= requiredRoleIndex;
}

// Verify cron job authentication
export function verifyCronAuth(request: NextRequest): boolean {
  const cronSecret = request.headers.get('x-cron-secret');
  const expectedSecret = process.env.CRON_SECRET;
  
  if (!expectedSecret) {
    console.error('CRON_SECRET not configured');
    return false;
  }
  
  return cronSecret === expectedSecret;
}

// Rate limiting helper
const rateLimitMap = new Map();

export function rateLimit(identifier: string, maxRequests: number = 100, windowMs: number = 60000): boolean {
  const now = Date.now();
  const windowStart = now - windowMs;
  
  if (!rateLimitMap.has(identifier)) {
    rateLimitMap.set(identifier, []);
  }
  
  const requests = rateLimitMap.get(identifier);
  
  // Remove old requests outside the window
  const recentRequests = requests.filter((timestamp: number) => timestamp > windowStart);
  
  if (recentRequests.length >= maxRequests) {
    return false; // Rate limit exceeded
  }
  
  // Add current request
  recentRequests.push(now);
  rateLimitMap.set(identifier, recentRequests);
  
  return true; // Request allowed
}

// Create default admin user (for initial setup)
export async function createDefaultAdmin(): Promise<void> {
  try {
    const existingAdmin = await query(
      'SELECT id FROM users WHERE role = $1 LIMIT 1',
      ['admin']
    );

    if (existingAdmin.rows.length > 0) {
      console.log('Admin user already exists');
      return;
    }

    const defaultPassword = 'admin123'; // Should be changed after first login
    const hashedPassword = await hashPassword(defaultPassword);

    await query(
      `INSERT INTO users (email, password_hash, first_name, last_name, role, company_name) 
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        'admin@louissenegalaviation.com',
        hashedPassword,
        'System',
        'Administrator',
        'admin',
        'Louis Senegal Aviation'
      ]
    );

    console.log('Default admin user created');
    console.log('Email: admin@louissenegalaviation.com');
    console.log('Password: admin123 (PLEASE CHANGE THIS)');
  } catch (error) {
    console.error('Error creating default admin:', error);
  }
}

// Password strength validation
export function validatePasswordStrength(password: string): {
  isValid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}