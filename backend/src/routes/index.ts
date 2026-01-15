import { Router } from 'express';
import authRoutes from './auth';
import curiosityRoutes from './curiosity';
import questionRoutes from './social';
import insightRoutes from './insights';
import profileRoutes from './profile';

const router = Router();

// Auth routes
router.use('/auth', authRoutes);

// Curiosity routes
router.use('/curiosity', curiosityRoutes);

// Question routes (for /question/:id/respond and /question/:id/hide)
router.use('/question', questionRoutes);

// Insights routes
router.use('/insights', insightRoutes);

// Profile routes
router.use('/profile', profileRoutes);

export default router;
