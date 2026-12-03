import { reddit } from '@devvit/web/server';
import { dayNumber, eventForDay, utcDay } from '../../shared/game';

export const createPost = async () => {
  const day = utcDay(Date.now());
  const ev = eventForDay(day);
  return await reddit.submitCustomPost({
    title: `Echo City · Day ${dayNumber(day)}: ${ev.icon} ${ev.name}! Dispatch your crews`,
  });
};
