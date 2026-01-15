import { User, PrivacySettings, Visibility, Curiosity, Question, WeeklyInsight } from '../models';
import { userRepository } from '../repositories/userRepository';
import { curiosityRepository } from '../repositories/curiosityRepository';
import { questionRepository } from '../repositories/questionRepository';
import { insightRepository } from '../repositories/insightRepository';
import { sessionRepository } from '../repositories/sessionRepository';
import { NotFoundError, ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';

export interface UpdateProfileInput {
    displayName?: string;
}

export interface UpdatePrivacyInput {
    defaultVisibility?: Visibility;
    showInPublicFeed?: boolean;
    allowQuestions?: boolean;
}

export interface UserDataExport {
    user: {
        id: string;
        email?: string;
        displayName?: string;
        isAnonymous: boolean;
        privacySettings: PrivacySettings;
        createdAt: Date;
    };
    curiosities: Array<{
        id: string;
        text: string;
        mood: string;
        visibility: string;
        expansion?: {
            deeperQuestions: string[];
            relatedTopics: string[];
            contrastingPerspectives: string[];
            reflectionPrompts: string[];
            generatedAt: Date;
        };
        createdAt: Date;
    }>;
    questions: Array<{
        id: string;
        curiosityId: string;
        text: string;
        response?: string;
        createdAt: Date;
    }>;
    insights: Array<{
        id: string;
        weekStart: Date;
        weekEnd: Date;
        topicClusters: any[];
        observations: string[];
        curiosityCount: number;
        createdAt: Date;
    }>;
    exportedAt: Date;
}

export const profileService = {
    /**
     * Gets user profile
     * Requirements: 9.1
     */
    async getProfile(userId: string): Promise<User> {
        const user = await userRepository.findById(userId);
        if (!user) {
            throw new NotFoundError('User');
        }
        return user;
    },

    /**
     * Updates user profile
     * Requirements: 9.1
     */
    async updateProfile(userId: string, input: UpdateProfileInput): Promise<User> {
        const user = await userRepository.findById(userId);
        if (!user) {
            throw new NotFoundError('User');
        }

        // Validate display name if provided
        if (input.displayName !== undefined) {
            if (input.displayName.length > 100) {
                throw new ValidationError('Display name too long', {
                    displayName: 'Display name must be 100 characters or less'
                });
            }
        }

        const updatedUser = await userRepository.update(userId, {
            displayName: input.displayName
        });

        logger.info('Profile updated', { userId });

        return updatedUser;
    },

    /**
     * Updates user privacy settings
     * Requirements: 9.2, 9.3, 9.6
     */
    async updatePrivacySettings(userId: string, input: UpdatePrivacyInput): Promise<User> {
        const user = await userRepository.findById(userId);
        if (!user) {
            throw new NotFoundError('User');
        }

        // Merge with existing privacy settings
        const updatedPrivacySettings: PrivacySettings = {
            ...user.privacySettings,
            ...(input.defaultVisibility !== undefined && { defaultVisibility: input.defaultVisibility }),
            ...(input.showInPublicFeed !== undefined && { showInPublicFeed: input.showInPublicFeed }),
            ...(input.allowQuestions !== undefined && { allowQuestions: input.allowQuestions })
        };

        // Validate visibility value
        if (input.defaultVisibility !== undefined) {
            const validVisibilities = Object.values(Visibility);
            if (!validVisibilities.includes(input.defaultVisibility)) {
                throw new ValidationError('Invalid visibility', {
                    defaultVisibility: `Visibility must be one of: ${validVisibilities.join(', ')}`
                });
            }
        }

        const updatedUser = await userRepository.update(userId, {
            privacySettings: updatedPrivacySettings
        });

        logger.info('Privacy settings updated', { userId });

        return updatedUser;
    },

    /**
     * Exports all user data
     * Requirements: 9.4
     */
    async exportUserData(userId: string): Promise<UserDataExport> {
        const user = await userRepository.findById(userId);
        if (!user) {
            throw new NotFoundError('User');
        }

        // Get all user's curiosities
        const curiositiesResult = await curiosityRepository.findByUserId(userId, { page: 1, limit: 1000 });

        // Get all questions authored by user
        const questionsResult = await questionRepository.findByAuthorId(userId, { page: 1, limit: 1000 });

        // Get all user's insights
        const insightsResult = await insightRepository.findByUserId(userId, { page: 1, limit: 100 });

        const exportData: UserDataExport = {
            user: {
                id: user.id,
                email: user.email,
                displayName: user.displayName,
                isAnonymous: user.isAnonymous,
                privacySettings: user.privacySettings,
                createdAt: user.createdAt
            },
            curiosities: curiositiesResult.items.map(c => ({
                id: c.id,
                text: c.text,
                mood: c.mood,
                visibility: c.visibility,
                expansion: c.expansion,
                createdAt: c.createdAt
            })),
            questions: questionsResult.items.map(q => ({
                id: q.id,
                curiosityId: q.curiosityId,
                text: q.text,
                response: q.response,
                createdAt: q.createdAt
            })),
            insights: insightsResult.items.map(i => ({
                id: i.id,
                weekStart: i.weekStart,
                weekEnd: i.weekEnd,
                topicClusters: i.topicClusters,
                observations: i.observations,
                curiosityCount: i.curiosityCount,
                createdAt: i.createdAt
            })),
            exportedAt: new Date()
        };

        logger.info('User data exported', {
            userId,
            curiosityCount: exportData.curiosities.length,
            questionCount: exportData.questions.length,
            insightCount: exportData.insights.length
        });

        return exportData;
    },

    /**
     * Deletes user account and all associated data
     * Requirements: 9.5
     */
    async deleteAccount(userId: string): Promise<void> {
        const user = await userRepository.findById(userId);
        if (!user) {
            throw new NotFoundError('User');
        }

        // Delete all sessions first
        await sessionRepository.deleteByUserId(userId);

        // Delete user (cascades to curiosities, questions, insights due to ON DELETE CASCADE)
        await userRepository.delete(userId);

        logger.info('Account deleted', { userId });
    }
};
