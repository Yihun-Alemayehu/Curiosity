import { Request, Response, NextFunction } from 'express';
import { profileService } from '../services';
import { AuthenticationError } from '../utils/errors';
import { logger } from '../utils/logger';

/**
 * GET /profile
 * Gets the current user's profile
 * Requirements: 9.1
 */
export const getProfile = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const profile = await profileService.getProfile(user.id);

        res.status(200).json({
            success: true,
            data: {
                profile: {
                    id: profile.id,
                    email: profile.email,
                    displayName: profile.displayName,
                    isAnonymous: profile.isAnonymous,
                    privacySettings: profile.privacySettings,
                    createdAt: profile.createdAt,
                    updatedAt: profile.updatedAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * PUT /profile
 * Updates the current user's profile
 * Requirements: 9.1
 */
export const updateProfile = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const { displayName } = req.body;

        const profile = await profileService.updateProfile(user.id, { displayName });

        res.status(200).json({
            success: true,
            data: {
                profile: {
                    id: profile.id,
                    email: profile.email,
                    displayName: profile.displayName,
                    isAnonymous: profile.isAnonymous,
                    privacySettings: profile.privacySettings,
                    createdAt: profile.createdAt,
                    updatedAt: profile.updatedAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * PUT /profile/privacy
 * Updates the current user's privacy settings
 * Requirements: 9.2
 */
export const updatePrivacySettings = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const { defaultVisibility, showInPublicFeed, allowQuestions } = req.body;

        const profile = await profileService.updatePrivacySettings(user.id, {
            defaultVisibility,
            showInPublicFeed,
            allowQuestions
        });

        res.status(200).json({
            success: true,
            data: {
                profile: {
                    id: profile.id,
                    email: profile.email,
                    displayName: profile.displayName,
                    isAnonymous: profile.isAnonymous,
                    privacySettings: profile.privacySettings,
                    createdAt: profile.createdAt,
                    updatedAt: profile.updatedAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * POST /profile/export
 * Exports all user data
 * Requirements: 9.4
 */
export const exportUserData = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const exportData = await profileService.exportUserData(user.id);

        res.status(200).json({
            success: true,
            data: {
                export: exportData
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * DELETE /profile
 * Deletes the current user's account and all associated data
 * Requirements: 9.5
 */
export const deleteAccount = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        await profileService.deleteAccount(user.id);

        res.status(200).json({
            success: true,
            message: 'Account deleted successfully'
        });
    } catch (error) {
        next(error);
    }
};
