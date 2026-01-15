import { Request, Response, NextFunction } from 'express';
import { authService } from '../services';
import { AuthenticationError } from '../utils/errors';
import { User } from '../models';
import { logger } from '../utils/logger';

// Extend Express Request type to include user
declare global {
    namespace Express {
        interface Request {
            user?: User;
            session?: {
                id: string;
                token: string;
                expiresAt: Date;
            };
        }
    }
}

/**
 * Extracts the bearer token from the Authorization header
 */
function extractToken(req: Request): string | null {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return null;
    }
    return authHeader.substring(7);
}

/**
 * Authentication middleware - requires valid session
 * Requirements: 1.2 - Maintain session persistence
 * Requirements: 2.4 - Return appropriate error without revealing sensitive info
 */
export const authenticate = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const token = extractToken(req);

        if (!token) {
            throw new AuthenticationError('Authentication required');
        }

        const result = await authService.validateSession(token);

        if (!result) {
            throw new AuthenticationError('Invalid or expired session');
        }

        // Attach user and session to request
        req.user = result.user;
        req.session = {
            id: result.session.id,
            token: result.session.token,
            expiresAt: result.session.expiresAt
        };

        next();
    } catch (error) {
        if (error instanceof AuthenticationError) {
            next(error);
        } else {
            logger.error('Authentication error', { error });
            next(new AuthenticationError('Authentication failed'));
        }
    }
};

/**
 * Optional authentication middleware - attaches user if token is valid, but doesn't require it
 * Useful for endpoints that behave differently for authenticated vs anonymous users
 */
export const authenticateOptional = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const token = extractToken(req);

        if (!token) {
            // No token provided, continue without user
            next();
            return;
        }

        const result = await authService.validateSession(token);

        if (result) {
            // Valid session, attach user
            req.user = result.user;
            req.session = {
                id: result.session.id,
                token: result.session.token,
                expiresAt: result.session.expiresAt
            };
        }

        next();
    } catch (error) {
        // Log error but continue without user
        logger.warn('Optional authentication failed', { error });
        next();
    }
};

/**
 * Middleware to require registered (non-anonymous) user
 * Must be used after authenticate middleware
 */
export const requireRegistered = (
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    if (!req.user) {
        next(new AuthenticationError('Authentication required'));
        return;
    }

    if (req.user.isAnonymous) {
        next(new AuthenticationError('This action requires a registered account'));
        return;
    }

    next();
};

/**
 * Middleware to require anonymous user
 * Must be used after authenticate middleware
 * Useful for migration endpoint
 */
export const requireAnonymous = (
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    if (!req.user) {
        next(new AuthenticationError('Authentication required'));
        return;
    }

    if (!req.user.isAnonymous) {
        next(new AuthenticationError('This action is only available for anonymous users'));
        return;
    }

    next();
};
