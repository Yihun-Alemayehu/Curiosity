import { Router } from 'express';
import {
    addQuestion,
    getQuestions,
    respondToQuestion,
    hideQuestion
} from '../../controllers/socialController';
import { validateBody, validateParams, validateQuery } from '../../middleware/validation';
import { authenticate, authenticateOptional } from '../../middleware/auth';
import {
    addQuestionSchema,
    respondToQuestionSchema,
    questionIdSchema,
    curiosityIdSchema,
    paginationSchema
} from './validation';

// Router for question-specific routes (/question/...)
export const questionRouter = Router();

/**
 * @swagger
 * /question/{id}/respond:
 *   post:
 *     summary: Respond to a question
 *     description: Allows the curiosity owner to respond to a question
 *     tags: [Social]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - response
 *             properties:
 *               response:
 *                 type: string
 *                 maxLength: 2000
 *     responses:
 *       200:
 *         description: Response added
 *       403:
 *         description: Only curiosity owner can respond
 */
questionRouter.post(
    '/:id/respond',
    authenticate,
    validateParams(questionIdSchema),
    validateBody(respondToQuestionSchema),
    respondToQuestion
);

/**
 * @swagger
 * /question/{id}/hide:
 *   post:
 *     summary: Hide a question
 *     description: Allows the curiosity owner to hide an inappropriate question
 *     tags: [Social]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Question hidden
 *       403:
 *         description: Only curiosity owner can hide questions
 */
questionRouter.post(
    '/:id/hide',
    authenticate,
    validateParams(questionIdSchema),
    hideQuestion
);


// Router for curiosity-related social routes (/curiosity/:id/...)
export const curiositySocialRouter = Router({ mergeParams: true });

/**
 * @swagger
 * /curiosity/{id}/question:
 *   post:
 *     summary: Add a question
 *     description: Adds a question to a curiosity. Comments must be phrased as questions.
 *     tags: [Social]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Curiosity ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - text
 *             properties:
 *               text:
 *                 type: string
 *                 minLength: 5
 *                 maxLength: 2000
 *                 example: What inspired you to explore this topic?
 *     responses:
 *       201:
 *         description: Question added
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     question:
 *                       $ref: '#/components/schemas/Question'
 *       400:
 *         description: Comment must be phrased as a question
 */
curiositySocialRouter.post(
    '/question',
    authenticate,
    validateParams(curiosityIdSchema),
    validateBody(addQuestionSchema),
    addQuestion
);

/**
 * @swagger
 * /curiosity/{id}/questions:
 *   get:
 *     summary: Get questions for a curiosity
 *     description: Returns all questions for a curiosity with pagination
 *     tags: [Social]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Questions list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     questions:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Question'
 *                     pagination:
 *                       $ref: '#/components/schemas/Pagination'
 */
curiositySocialRouter.get(
    '/questions',
    authenticateOptional,
    validateParams(curiosityIdSchema),
    validateQuery(paginationSchema),
    getQuestions
);

export default questionRouter;
