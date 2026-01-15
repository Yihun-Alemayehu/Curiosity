import {
    Curiosity,
    Mood,
    Visibility,
    Pagination,
    PaginatedResult,
    CreateCuriosityInput,
    UpdateCuriosityInput
} from '../models';
import { curiosityRepository } from '../repositories/curiosityRepository';
import { userRepository } from '../repositories/userRepository';
import { aiService } from './aiService';
import { ValidationError, NotFoundError, AuthorizationError } from '../utils/errors';
import { logger } from '../utils/logger';

// Validation constants
const MAX_CURIOSITY_TEXT_LENGTH = 5000;
const MIN_CURIOSITY_TEXT_LENGTH = 1;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

/**
 * Validates curiosity text
 * Requirements: 3.5 - Reject empty or too long text
 */
function validateCuriosityText(text: string): void {
    if (!text || text.trim().length < MIN_CURIOSITY_TEXT_LENGTH) {
        throw new ValidationError('Curiosity text is required', { text: 'Text cannot be empty' });
    }
    if (text.length > MAX_CURIOSITY_TEXT_LENGTH) {
        throw new ValidationError('Curiosity text too long', {
            text: `Text must be ${MAX_CURIOSITY_TEXT_LENGTH} characters or less`
        });
    }
}

/**
 * Validates mood value
 * Requirements: 3.2
 */
function validateMood(mood: string): Mood {
    const validMoods = Object.values(Mood);
    if (!validMoods.includes(mood as Mood)) {
        throw new ValidationError('Invalid mood', {
            mood: `Mood must be one of: ${validMoods.join(', ')}`
        });
    }
    return mood as Mood;
}

/**
 * Validates visibility value
 * Requirements: 3.3, 3.4
 */
function validateVisibility(visibility: string): Visibility {
    const validVisibilities = Object.values(Visibility);
    if (!validVisibilities.includes(visibility as Visibility)) {
        throw new ValidationError('Invalid visibility', {
            visibility: `Visibility must be one of: ${validVisibilities.join(', ')}`
        });
    }
    return visibility as Visibility;
}

/**
 * Normalizes pagination parameters
 */
function normalizePagination(pagination?: Partial<Pagination>): Pagination {
    const page = Math.max(1, pagination?.page || 1);
    const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, pagination?.limit || DEFAULT_PAGE_SIZE));
    return { page, limit };
}

export const curiosityService = {
    /**
     * Creates a new curiosity with validation
     * Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6
     */
    async create(input: CreateCuriosityInput): Promise<Curiosity> {
        // Validate text
        validateCuriosityText(input.text);

        // Validate mood
        const mood = validateMood(input.mood);

        // Validate visibility
        const visibility = validateVisibility(input.visibility);

        // Verify user exists
        const user = await userRepository.findById(input.userId);
        if (!user) {
            throw new NotFoundError('User');
        }

        // Generate embedding for the curiosity text
        // Requirements: 3.6, 11.1, 11.2
        let embedding: number[] | undefined;
        try {
            embedding = await aiService.generateEmbedding(input.text.trim());
            logger.debug('Embedding generated for curiosity', {
                userId: input.userId,
                embeddingLength: embedding.length
            });
        } catch (error: any) {
            // Log the error but don't fail curiosity creation
            // Embedding can be generated later if needed
            logger.warn('Failed to generate embedding for curiosity', {
                userId: input.userId,
                error: error.message
            });
        }

        // Create curiosity with embedding
        const curiosity = await curiosityRepository.create({
            userId: input.userId,
            text: input.text.trim(),
            mood,
            visibility,
            embedding
        });

        logger.info('Curiosity created', {
            curiosityId: curiosity.id,
            userId: input.userId,
            visibility,
            hasEmbedding: !!embedding
        });

        return curiosity;
    },

    /**
     * Gets a curiosity by ID with visibility check
     * Requirements: 3.4
     */
    async getById(id: string, requestingUserId?: string): Promise<Curiosity> {
        const curiosity = await curiosityRepository.findById(id);

        if (!curiosity) {
            throw new NotFoundError('Curiosity');
        }

        // Check visibility - private curiosities only visible to owner
        if (curiosity.visibility === Visibility.PRIVATE) {
            if (!requestingUserId || curiosity.userId !== requestingUserId) {
                throw new NotFoundError('Curiosity');
            }
        }

        return curiosity;
    },

    /**
     * Updates a curiosity (owner only)
     * Requirements: 6.3
     */
    async update(
        id: string,
        userId: string,
        input: UpdateCuriosityInput
    ): Promise<Curiosity> {
        // Verify ownership
        const isOwner = await curiosityRepository.isOwner(id, userId);
        if (!isOwner) {
            // Check if curiosity exists at all
            const exists = await curiosityRepository.findById(id);
            if (!exists) {
                throw new NotFoundError('Curiosity');
            }
            throw new AuthorizationError('You can only edit your own curiosities');
        }

        // Validate updates if provided
        const updates: any = {};

        if (input.text !== undefined) {
            validateCuriosityText(input.text);
            updates.text = input.text.trim();
        }

        if (input.mood !== undefined) {
            updates.mood = validateMood(input.mood);
        }

        if (input.visibility !== undefined) {
            updates.visibility = validateVisibility(input.visibility);
        }

        const curiosity = await curiosityRepository.update(id, updates);

        logger.info('Curiosity updated', { curiosityId: id, userId });

        return curiosity;
    },

    /**
     * Deletes a curiosity (owner only)
     * Requirements: 6.4
     */
    async delete(id: string, userId: string): Promise<void> {
        // Verify ownership
        const isOwner = await curiosityRepository.isOwner(id, userId);
        if (!isOwner) {
            // Check if curiosity exists at all
            const exists = await curiosityRepository.findById(id);
            if (!exists) {
                throw new NotFoundError('Curiosity');
            }
            throw new AuthorizationError('You can only delete your own curiosities');
        }

        await curiosityRepository.delete(id);

        logger.info('Curiosity deleted', { curiosityId: id, userId });
    },

    /**
     * Gets user's curiosities for timeline
     * Requirements: 6.1
     */
    async getUserCuriosities(
        userId: string,
        pagination?: Partial<Pagination>
    ): Promise<PaginatedResult<Curiosity>> {
        const normalizedPagination = normalizePagination(pagination);
        return curiosityRepository.findByUserId(userId, normalizedPagination);
    },

    /**
     * Gets public feed with pagination
     * Requirements: 4.1
     */
    async getPublicFeed(pagination?: Partial<Pagination>): Promise<PaginatedResult<Curiosity>> {
        const normalizedPagination = normalizePagination(pagination);
        return curiosityRepository.findPublic(normalizedPagination);
    },

    /**
     * Gets similar curiosities based on embedding similarity
     * Requirements: 11.3
     */
    async getSimilarCuriosities(
        curiosityId: string,
        requestingUserId?: string,
        limit: number = 5
    ): Promise<Curiosity[]> {
        // First verify the curiosity exists and is accessible
        const curiosity = await this.getById(curiosityId, requestingUserId);

        if (!curiosity) {
            throw new NotFoundError('Curiosity');
        }

        // Get similar curiosities (only public ones unless it's the owner)
        const excludePrivate = curiosity.userId !== requestingUserId;

        const similarCuriosities = await curiosityRepository.findSimilar(
            curiosityId,
            Math.min(limit, 20), // Cap at 20
            excludePrivate
        );

        logger.debug('Found similar curiosities', {
            curiosityId,
            count: similarCuriosities.length
        });

        return similarCuriosities;
    },

    /**
     * Gets personalized feed based on user's curiosity history
     * Requirements: 4.2, 11.4
     */
    async getPersonalizedFeed(
        userId: string,
        pagination?: Partial<Pagination>
    ): Promise<PaginatedResult<Curiosity>> {
        const normalizedPagination = normalizePagination(pagination);

        // Get user's recent embeddings to build interest profile
        const userEmbeddings = await curiosityRepository.getUserEmbeddings(userId, 20);

        // If user has no embeddings, fall back to public feed
        // Requirements: 4.4 - Fall back to trending when no personalization data
        if (userEmbeddings.length === 0) {
            logger.debug('No user embeddings found, falling back to public feed', { userId });
            return this.getPublicFeed(normalizedPagination);
        }

        // Calculate average embedding as user's interest profile
        const interestProfile = calculateAverageEmbedding(userEmbeddings);

        // Find curiosities similar to user's interest profile
        const result = await curiosityRepository.findByEmbeddingSimilarity(
            interestProfile,
            normalizedPagination,
            userId // Exclude user's own curiosities
        );

        // If no results, fall back to public feed
        if (result.items.length === 0) {
            logger.debug('No personalized results, falling back to public feed', { userId });
            return this.getPublicFeed(normalizedPagination);
        }

        logger.debug('Personalized feed generated', {
            userId,
            itemCount: result.items.length
        });

        return result;
    },

    /**
     * Generates AI expansion for a curiosity and stores it
     * Requirements: 5.2, 5.3
     */
    async generateExpansion(
        curiosityId: string,
        requestingUserId: string
    ): Promise<Curiosity> {
        // Get the curiosity (this also checks visibility)
        const curiosity = await this.getById(curiosityId, requestingUserId);

        // Generate expansion using AI service
        const expansion = await aiService.generateExpansion(curiosity.text);

        // Store the structured expansion with the curiosity
        const updatedCuriosity = await curiosityRepository.update(curiosityId, {
            expansionDeeperQuestions: expansion.deeperQuestions,
            expansionRelatedTopics: expansion.relatedTopics,
            expansionContrastingPerspectives: expansion.contrastingPerspectives,
            expansionReflectionPrompts: expansion.reflectionPrompts,
            expansionGeneratedAt: expansion.generatedAt
        });

        logger.info('Expansion generated and stored', {
            curiosityId,
            requestingUserId,
            deeperQuestions: expansion.deeperQuestions.length,
            relatedTopics: expansion.relatedTopics.length
        });

        return updatedCuriosity;
    }
};

/**
 * Calculates the average of multiple embedding vectors
 * Used to create a user's interest profile from their curiosities
 */
function calculateAverageEmbedding(embeddings: number[][]): number[] {
    if (embeddings.length === 0) {
        return [];
    }

    const dimensions = embeddings[0].length;
    const average = new Array(dimensions).fill(0);

    for (const embedding of embeddings) {
        for (let i = 0; i < dimensions; i++) {
            average[i] += embedding[i];
        }
    }

    for (let i = 0; i < dimensions; i++) {
        average[i] /= embeddings.length;
    }

    return average;
}
