import { Router } from 'express';
import {
    getWeeklyInsights,
    getInsightsHistory,
    refreshInsights
} from '../../controllers/insightController';
import { validateQuery } from '../../middleware/validation';
import { authenticate } from '../../middleware/auth';
import { paginationSchema } from './validation';

const router = Router();

/**
 * @swagger
 * /insights/weekly:
 *   get:
 *     summary: Get weekly insights
 *     description: Returns the current week's AI-generated insights about user's curiosities
 *     tags: [Insights]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Weekly insights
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
 *                     insight:
 *                       $ref: '#/components/schemas/WeeklyInsight'
 *       401:
 *         description: Authentication required
 */
router.get('/weekly', authenticate, getWeeklyInsights);

/**
 * @swagger
 * /insights/history:
 *   get:
 *     summary: Get insights history
 *     description: Returns historical weekly insights with pagination
 *     tags: [Insights]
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
 *           default: 10
 *     responses:
 *       200:
 *         description: Historical insights
 */
router.get('/history', authenticate, validateQuery(paginationSchema), getInsightsHistory);

/**
 * @swagger
 * /insights/refresh:
 *   post:
 *     summary: Refresh weekly insights
 *     description: Forces regeneration of current week's insights
 *     tags: [Insights]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Insights refreshed
 */
router.post('/refresh', authenticate, refreshInsights);

export default router;
