import express from 'express';
import {
    fetchGameState,
    updateGameStateUnified,
    markAnswer,
    fetchAvailableCategories,
} from '../controllers/gameState.controller';
import { authenticateUser, authorizeRoles } from '../../../middlewares/authMiddleware';
import { requireSessionScope } from '../utils/sessionScope';

const router = express.Router();

// Team and Admin can fetch game state
router.get('/current', authenticateUser, requireSessionScope, fetchGameState);

// Fetch available categories for spin wheel
router.get('/categories', authenticateUser, requireSessionScope, fetchAvailableCategories);


// UNIFIED ENDPOINT - Admin only (NEW - RECOMMENDED)
router.patch('/', authenticateUser, requireSessionScope, authorizeRoles('ADMIN'), updateGameStateUnified);

// Mark answer as correct/wrong - Admin only (for verbal answer flow)
router.post('/mark-answer', authenticateUser, requireSessionScope, authorizeRoles('ADMIN'), markAnswer);


export default router;
