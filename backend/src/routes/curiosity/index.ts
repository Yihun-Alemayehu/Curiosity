import { Router } from 'express';
import {
    createCuriosity,
    getCuriosity,
    updateCuriosity,
    deleteCuriosity,
    getTimeline,
    getFeed,
    getPersonalizedFeed,
    exploreCuriosity,
    getSimilarCuriosities
} from '../../controllers/curiosityController';
import { validateBody, validateParams, validateQuery } from '../../middleware/validation';
import { authenticate, authenticateOptional } from '../../middleware/auth';
import {
    createCuriositySchema,
    updateCuriositySchema,
    curiosityIdSchema,
    paginationSchema,
    similarLimitSchema
} from './validation';
import { curiositySocialRouter } from '../social';

const router = Router();

/**
 * @swagger
 * /curiosity/timeline:
 *   get:
 *     summary: Get user's timeline
 *     description: Returns all curiosities created by the authenticated user
 *     tags: [Curiosity]
 *     security:
 *       - bearerAuth: []
 *     parameters:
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
 *           maximum: 100
 *     responses:
 *       200:
 *         description: User's curiosities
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
 *                     curiosities:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Curiosity'
 *                     pagination:
 *                       $ref: '#/components/schemas/Pagination'
 */
router.get('/timeline', authenticate, validateQuery(paginationSchema), getTimeline);


/**
 * @swagger
 * /curiosity/feed:
 *   get:
 *     summary: Get public feed
 *     description: Returns paginated public curiosities sorted by recency
 *     tags: [Curiosity]
 *     parameters:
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
 *         description: Public curiosities feed
 */
router.get('/feed', validateQuery(paginationSchema), getFeed);

/**
 * @swagger
 * /curiosity/personalized:
 *   get:
 *     summary: Get personalized feed
 *     description: Returns curiosities based on user's interests using embedding similarity
 *     tags: [Curiosity]
 *     security:
 *       - bearerAuth: []
 *     parameters:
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
 *         description: Personalized curiosities feed
 */
router.get('/personalized', authenticate, validateQuery(paginationSchema), getPersonalizedFeed);

/**
 * @swagger
 * /curiosity:
 *   post:
 *     summary: Create a curiosity
 *     description: Creates a new curiosity with text, mood, and visibility settings
 *     tags: [Curiosity]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - text
 *               - mood
 *               - visibility
 *             properties:
 *               text:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 5000
 *                 example: Why do birds migrate south for winter?
 *               mood:
 *                 type: string
 *                 enum: [curious, excited, puzzled, inspired, reflective]
 *                 example: curious
 *               visibility:
 *                 type: string
 *                 enum: [public, private]
 *                 example: public
 *     responses:
 *       201:
 *         description: Curiosity created successfully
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
 *                     curiosity:
 *                       $ref: '#/components/schemas/Curiosity'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Authentication required
 */
router.post('/', authenticate, validateBody(createCuriositySchema), createCuriosity);

/**
 * @swagger
 * /curiosity/{id}:
 *   get:
 *     summary: Get curiosity by ID
 *     description: Returns a single curiosity. Private curiosities only visible to owner.
 *     tags: [Curiosity]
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
 *         description: Curiosity details
 *       404:
 *         description: Curiosity not found
 */
router.get('/:id', authenticateOptional, validateParams(curiosityIdSchema), getCuriosity);


/**
 * @swagger
 * /curiosity/{id}:
 *   put:
 *     summary: Update curiosity
 *     description: Updates a curiosity (owner only)
 *     tags: [Curiosity]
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
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               text:
 *                 type: string
 *               mood:
 *                 type: string
 *                 enum: [curious, excited, puzzled, inspired, reflective]
 *               visibility:
 *                 type: string
 *                 enum: [public, private]
 *     responses:
 *       200:
 *         description: Curiosity updated
 *       403:
 *         description: Not authorized
 *       404:
 *         description: Curiosity not found
 */
router.put(
    '/:id',
    authenticate,
    validateParams(curiosityIdSchema),
    validateBody(updateCuriositySchema),
    updateCuriosity
);

/**
 * @swagger
 * /curiosity/{id}:
 *   delete:
 *     summary: Delete curiosity
 *     description: Deletes a curiosity (owner only)
 *     tags: [Curiosity]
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
 *         description: Curiosity deleted
 *       403:
 *         description: Not authorized
 *       404:
 *         description: Curiosity not found
 */
router.delete('/:id', authenticate, validateParams(curiosityIdSchema), deleteCuriosity);

/**
 * @swagger
 * /curiosity/{id}/explore:
 *   post:
 *     summary: Generate AI expansion
 *     description: Generates AI-powered exploration content for a curiosity
 *     tags: [Curiosity]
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
 *         description: Expansion generated
 *       503:
 *         description: AI service unavailable
 */
router.post('/:id/explore', authenticate, validateParams(curiosityIdSchema), exploreCuriosity);

/**
 * @swagger
 * /curiosity/{id}/similar:
 *   get:
 *     summary: Get similar curiosities
 *     description: Returns curiosities similar to the specified one based on embedding similarity
 *     tags: [Curiosity]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 5
 *           maximum: 20
 *     responses:
 *       200:
 *         description: Similar curiosities
 */
router.get(
    '/:id/similar',
    authenticateOptional,
    validateParams(curiosityIdSchema),
    validateQuery(similarLimitSchema),
    getSimilarCuriosities
);

// Social routes for curiosities
router.use('/:id', curiositySocialRouter);

export default router;
