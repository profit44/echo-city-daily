import { Hono } from 'hono';
import { createPost } from '../core/post';

export const scheduler = new Hono();

/** Cron (00:05 UTC daily, see devvit.json): opens a fresh daily post for the new city event. */
scheduler.post('/daily-post', async (c) => {
  try {
    const post = await createPost();
    console.log(`Daily Echo City post created: ${post.id}`);
    return c.json({ status: 'ok' }, 200);
  } catch (error) {
    console.error('Daily post failed', error);
    return c.json({ status: 'error' }, 500);
  }
});
