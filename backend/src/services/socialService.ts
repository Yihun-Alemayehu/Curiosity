import { Question, Pagination, PaginatedResult } from '../models';
import { questionRepository } from '../repositories/questionRepository';
import { curiosityRepository } from '../repositories/curiosityRepository';
import { userRepository } from '../repositories/userRepository';
import { ValidationError, NotFoundError, AuthorizationError } from '../utils/errors';
import { logger } from '../utils/logger';

// Validation constants
const MAX_QUESTION_TEXT_LENGTH = 2000;
const MIN_QUESTION_TEXT_LENGTH = 5;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

// Question validation patterns
// A question should end with a question mark or contain question words
const QUESTION_PATTERNS = [
    /\?$/,                                    // Ends with question mark
    /^(what|who|where|when|why|how|which|whose|whom|is|are|was|were|do|does|did|can|could|would|should|will|have|has|had)\b/i,
    /\b(what|who|where|when|why|how|which)\b.*\?/i  // Contains question word and question mark
];

/**
 * Validates that text is phrased as a question
 * Requirements: 8.1, 8.4
 */
function validateIsQuestion(text: string): boolean {
    const trimmedText = text.trim();

    // Check if text matches any question pattern
    return QUESTION_PATTERNS.some(pattern => pattern.test(trimmedText));
}

/**
 * Validates question text length
 */
function validateQuestionText(text: string): void {
    if (!text || text.trim().length < MIN_QUESTION_TEXT_LENGTH) {
        throw new ValidationError('Question text is too short', {
            text: `Question must be at least ${MIN_QUESTION_TEXT_LENGTH} characters`
        });
    }
    if (text.length > MAX_QUESTION_TEXT_LENGTH) {
        throw new ValidationError('Question text too long', {
            text: `Question must be ${MAX_QUESTION_TEXT_LENGTH} characters or less`
        });
    }
}

/**
 * Normalizes pagination parameters
 */
function normalizePagination(pagination?: Partial<Pagination>): Pagination {
    const page = Math.max(1, pagination?.page || 1);
    const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, pagination?.limit || DEFAULT_PAGE_SIZE));
    return { page, limit };
}

export const socialService = {
    /**
     * Validates if text is phrased as a question
     * Requirements: 8.1, 8.4
     */
    validateIsQuestion,

    /**
     * Adds a question to a curiosity
     * Requirements: 8.1, 8.2
     */
    async addQuestion(
        curiosityId: string,
        authorId: string,
        questionText: string
    ): Promise<Question> {
        // Validate question text length
        validateQuestionText(questionText);

        // Validate that it's actually a question
        if (!validateIsQuestion(questionText)) {
            throw new ValidationError(
                'Comment must be phrased as a question',
                { text: 'Please rephrase your comment as a question. Questions should end with a question mark (?) or start with words like what, why, how, etc.' }
            );
        }

        // Verify curiosity exists and is public (or owned by author)
        const curiosity = await curiosityRepository.findById(curiosityId);
        if (!curiosity) {
            throw new NotFoundError('Curiosity');
        }

        // Check if curiosity is accessible (public or owned by the question author)
        if (curiosity.visibility === 'private' && curiosity.userId !== authorId) {
            throw new NotFoundError('Curiosity');
        }

        // Verify author exists
        const author = await userRepository.findById(authorId);
        if (!author) {
            throw new NotFoundError('User');
        }

        // Check if the curiosity owner allows questions
        const curiosityOwner = await userRepository.findById(curiosity.userId);
        if (curiosityOwner?.privacySettings?.allowQuestions === false) {
            throw new ValidationError(
                'Questions are not allowed on this curiosity',
                { curiosity: 'The owner has disabled questions on their curiosities' }
            );
        }

        // Create the question
        const question = await questionRepository.create({
            curiosityId,
            authorId,
            text: questionText.trim()
        });

        logger.info('Question added', {
            questionId: question.id,
            curiosityId,
            authorId
        });

        return question;
    },

    /**
     * Gets questions for a curiosity with pagination
     * Requirements: 8.3
     */
    async getQuestions(
        curiosityId: string,
        requestingUserId?: string,
        pagination?: Partial<Pagination>
    ): Promise<PaginatedResult<Question>> {
        // Verify curiosity exists
        const curiosity = await curiosityRepository.findById(curiosityId);
        if (!curiosity) {
            throw new NotFoundError('Curiosity');
        }

        // Check if curiosity is accessible
        if (curiosity.visibility === 'private' && curiosity.userId !== requestingUserId) {
            throw new NotFoundError('Curiosity');
        }

        const normalizedPagination = normalizePagination(pagination);

        // Include hidden questions only if the requesting user is the curiosity owner
        const includeHidden = requestingUserId === curiosity.userId;

        return questionRepository.findByCuriosityId(
            curiosityId,
            normalizedPagination,
            includeHidden
        );
    },

    /**
     * Responds to a question (curiosity owner only)
     * Requirements: 8.5
     */
    async respondToQuestion(
        questionId: string,
        ownerId: string,
        response: string
    ): Promise<Question> {
        // Validate response
        if (!response || response.trim().length === 0) {
            throw new ValidationError('Response is required', { response: 'Response cannot be empty' });
        }
        if (response.length > MAX_QUESTION_TEXT_LENGTH) {
            throw new ValidationError('Response too long', {
                response: `Response must be ${MAX_QUESTION_TEXT_LENGTH} characters or less`
            });
        }

        // Verify question exists
        const question = await questionRepository.findById(questionId);
        if (!question) {
            throw new NotFoundError('Question');
        }

        // Verify the user is the curiosity owner
        const curiosityOwnerId = await questionRepository.getCuriosityOwnerId(questionId);
        if (curiosityOwnerId !== ownerId) {
            throw new AuthorizationError('Only the curiosity owner can respond to questions');
        }

        // Update the question with the response
        const updatedQuestion = await questionRepository.updateResponse(questionId, response.trim());

        logger.info('Question responded', {
            questionId,
            ownerId
        });

        return updatedQuestion;
    },

    /**
     * Hides a question (curiosity owner only)
     * Requirements: 8.5
     */
    async hideQuestion(questionId: string, ownerId: string): Promise<Question> {
        // Verify question exists
        const question = await questionRepository.findById(questionId);
        if (!question) {
            throw new NotFoundError('Question');
        }

        // Verify the user is the curiosity owner
        const curiosityOwnerId = await questionRepository.getCuriosityOwnerId(questionId);
        if (curiosityOwnerId !== ownerId) {
            throw new AuthorizationError('Only the curiosity owner can hide questions');
        }

        // Hide the question
        const hiddenQuestion = await questionRepository.hide(questionId);

        logger.info('Question hidden', {
            questionId,
            ownerId
        });

        return hiddenQuestion;
    }
};
