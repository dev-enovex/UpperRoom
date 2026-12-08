
import { Router } from 'express';

import {
  openConversation,
  listConversations,
  listMessages,
  sendMessage,
  getUnreadMessageCount,
  listStudentTutors
} from '../controllers/academyCommunicationController.js';

import { protect } from '../middleware/auth.js';

const r = Router();

r.use(protect);
r.get('/tutors', listStudentTutors);
r.get('/conversations', listConversations);
r.post('/conversations', openConversation);

r.get('/unread-count', getUnreadMessageCount);

r.get('/conversations/:conversationId/messages', listMessages);
r.post('/conversations/:conversationId/messages', sendMessage);

export default r;
