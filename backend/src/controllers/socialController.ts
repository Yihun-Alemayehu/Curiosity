import { Request, Response, NextFunction } from 'express';
import { socialService } from '../services';
import { AuthenticationError } from '../utils/errors';
import { logger } from '../utils/logger';

/**
 * POST /curiosity/:id/question
 * Adds a question to a curiosity
 * Requirements: 8.1, 8.2
 */
export const addQuestion = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const { id: curiosityId } = req.params;
        const { text } = req.body;

        const question = await socialService.addQuestion(curiosityId, user.id, text);

        res.status(201).json({
            success: true,
            data: {
                question: {
                    id: question.id,
                    curiosityId: question.curiosityId,
                    authorId: question.authorId,
                    text: question.text,
                    response: question.response,
                    hidden: question.hidden,
                    createdAt: question.createdAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * GET /curiosity/:id/questions
 * Gets questions for a curiosity
 * Requirements: 8.3
 */
export const getQuestions = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const { id: curiosityId } = req.params;
        const requestingUserId = req.user?.id;
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;

        const result = await socialService.getQuestions(
            curiosityId,
            requestingUserId,
            { page, limit }
        );

        res.status(200).json({
            success: true,
            data: {
                questions: result.items.map(q => ({
                    id: q.id,
                    curiosityId: q.curiosityId,
                    authorId: q.authorId,
                    text: q.text,
                    response: q.response,
                    hidden: q.hidden,
                    createdAt: q.createdAt
                })),
                pagination: {
                    total: result.total,
                    page: result.page,
                    limit: result.limit,
                    hasMore: result.hasMore
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * POST /question/:id/respond
 * Responds to a question (curiosity owner only)
 * Requirements: 8.5
 */
export const respondToQuestion = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const { id: questionId } = req.params;
        const { response } = req.body;

        const question = await socialService.respondToQuestion(questionId, user.id, response);

        res.status(200).json({
            success: true,
            data: {
                question: {
                    id: question.id,
                    curiosityId: question.curiosityId,
                    authorId: question.authorId,
                    text: question.text,
                    response: question.response,
                    hidden: question.hidden,
                    createdAt: question.createdAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * POST /question/:id/hide
 * Hides a question (curiosity owner only)
 * Requirements: 8.5
 */
export const hideQuestion = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const { id: questionId } = req.params;

        const question = await socialService.hideQuestion(questionId, user.id);

        res.status(200).json({
            success: true,
            data: {
                question: {
                    id: question.id,
                    curiosityId: question.curiosityId,
                    authorId: question.authorId,
                    text: question.text,
                    response: question.response,
                    hidden: question.hidden,
                    createdAt: question.createdAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};
