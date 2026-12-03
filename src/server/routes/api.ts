import { Hono } from 'hono';
import type { Context as HonoContext } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type { BuildRequest, DispatchRequest, ErrorResponse, ShareResponse } from '../../shared/api';
import { EchoCity, GameError } from '../../shared/service';

export const api = new Hono();

const game = () => new EchoCity(redis);

async function currentUser(): Promise<string | null> {
  try {
    return (await reddit.getCurrentUsername()) ?? null;
  } catch {
    return null;
  }
}

function fail(c: HonoContext, error: unknown) {
  if (error instanceof GameError) {
    return c.json<ErrorResponse>({ status: 'error', message: error.message }, error.status === 401 ? 401 : error.status === 403 ? 403 : error.status === 409 ? 409 : 400);
  }
  console.error('Echo City API error', error);
  return c.json<ErrorResponse>({ status: 'error', message: 'The city servers hiccuped. Please try again.' }, 500);
}

api.get('/state', async (c) => {
  try {
    return c.json(await game().state(await currentUser()));
  } catch (e) {
    return fail(c, e);
  }
});

api.post('/dispatch', async (c) => {
  try {
    const body = await c.req.json<DispatchRequest>().catch(() => ({ crews: [] }));
    return c.json(await game().dispatch(await currentUser(), body.crews));
  } catch (e) {
    return fail(c, e);
  }
});

api.post('/build', async (c) => {
  try {
    const body = await c.req.json<BuildRequest>().catch(() => ({ tile: -1, kind: 'home' as const }));
    return c.json({ type: 'build', state: await game().build(await currentUser(), body.tile, body.kind) });
  } catch (e) {
    return fail(c, e);
  }
});

/** Posts the player's emoji result grid as a comment on the game post, as the player. */
api.post('/share', async (c) => {
  try {
    const user = await currentUser();
    const g = game();
    const text = await g.shareText(user);
    const { postId } = context;
    if (!postId || !user) throw new GameError('No post to comment on.');
    try {
      await reddit.submitComment({ id: postId, text, runAs: 'USER' });
      await g.markCommented(user);
      return c.json<ShareResponse>({ type: 'share', posted: true, text, message: 'Result posted to the comments!' });
    } catch (err) {
      console.error('submitComment failed', err);
      return c.json<ShareResponse>({ type: 'share', posted: false, text, message: 'Could not post the comment. Copied text instead.' });
    }
  } catch (e) {
    return fail(c, e);
  }
});
