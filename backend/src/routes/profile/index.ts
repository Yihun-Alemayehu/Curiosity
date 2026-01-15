import { Router } from 'express';
import {
    getProfile,
    updateProfile,
    updatePrivacySettings,
    exportUserData,
    deleteAccount
} from '../../controllers/profileController';
import { validateBody } from '../../middleware/validation';
import { authenticate } from '../../middleware/auth';
import { updateProfileSchema, updatePrivacySchema } from './validation';

const router = Router();

/**
 * @swagger
 * /profile:
 *   get:
 *     summary: Get user profile
 *     description: Returns the current user's profile information
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile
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
 *                     profile:
 *                       $ref: '#/components/schemas/User'
 *       401:
 *         description: Authentication required
 */
router.get('/', authenticate, getProfile);

/**
 * @swagger
 * /profile:
 *   put:
 *     summary: Update profile
 *     description: Updates the current user's profile information
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               displayName:
 *                 type: string
 *                 maxLength: 100
 *     responses:
 *       200:
 *         description: Profile updated
 */
router.put('/', authenticate, validateBody(updateProfileSchema), updateProfile);

/**
 * @swagger
 * /profile/privacy:
 *   put:
 *     summary: Update privacy settings
 *     description: Updates the current user's privacy settings
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               defaultVisibility:
 *                 type: string
 *                 enum: [public, private]
 *               showInPublicFeed:
 *                 type: boolean
 *               allowQuestions:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Privacy settings updated
 */
router.put('/privacy', authenticate, validateBody(updatePrivacySchema), updatePrivacySettings);

/**
 * @swagger
 * /profile/export:
 *   post:
 *     summary: Export user data
 *     description: Exports all user data including curiosities, questions, and insights
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User data export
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
 *                     export:
 *                       type: object
 *                       properties:
 *                         user:
 *                           type: object
 *                         curiosities:
 *                           type: array
 *                         questions:
 *                           type: array
 *                         insights:
 *                           type: array
 *                         exportedAt:
 *                           type: string
 *                           format: date-time
 */
router.post('/export', authenticate, exportUserData);

/**
 * @swagger
 * /profile:
 *   delete:
 *     summary: Delete account
 *     description: Permanently deletes the user account and all associated data
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Account deleted
 *       401:
 *         description: Authentication required
 */
router.delete('/', authenticate, deleteAccount);

export default router;
