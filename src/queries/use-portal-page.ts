import { useCallback, useEffect, useRef, useState } from 'react';
import { agentsApi } from '@/api/agents.api';
import { withoutRequest } from '@/features/marketplace/activation/use-sequential-run';
import { getHttpStatus } from '@/lib/api-errors';
import type { AgentPortalGesture, AgentPortalPage } from '@/types/agents.types';

const PICTURE_EVERY = 900;
const PICTURE_AFTER_GESTURE = 250;
const STATE_EVERY = 2_000;

/**
 * The page of a site while the person signs in: its picture, read again and again, and whether they are in. On the picture there can be their identity: it never enters the cache
 * of the queries, and every picture is dropped when the next one arrives.
 */
export function usePortalPage(id: string, opened: AgentPortalPage) {
  const [page, setPage] = useState(opened);
  const [picture, setPicture] = useState<string | null>(null);
  const [lost, setLost] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const hurry = useRef<() => void>(() => undefined);
  const live = page.state === 'open';

  useEffect(() => {
    if (!live) return;
    let over = false;
    let shown: string | null = null;
    let timer = 0;
    let reading = false;
    const later = (delay: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void read(), delay);
    };
    async function read() {
      if (reading) return;
      reading = true;
      try {
        if (!document.hidden) {
          const next = URL.createObjectURL(await agentsApi.portals.page.picture(id));
          if (over) {
            URL.revokeObjectURL(next);
            return;
          }
          const before = shown;
          shown = next;
          setPicture(next);
          setLost(false);
          // The picture before is still on the screen until the new one is drawn.
          if (before) window.setTimeout(() => URL.revokeObjectURL(before), 1000);
        }
      } catch (problem) {
        // Between one page and the other there is none: only a real failure is said.
        if (!over && getHttpStatus(problem) !== 404) setLost(true);
      } finally {
        reading = false;
        if (!over) later(PICTURE_EVERY);
      }
    }
    hurry.current = () => later(PICTURE_AFTER_GESTURE);
    void read();
    return () => {
      over = true;
      window.clearTimeout(timer);
      hurry.current = () => undefined;
      if (shown) URL.revokeObjectURL(shown);
    };
  }, [id, live]);

  useEffect(() => {
    if (!live) return;
    let over = false;
    let timer = 0;
    async function look() {
      try {
        const next = await agentsApi.portals.page.state(id);
        if (!over) setPage(next);
      } catch {
        if (!over) setLost(true);
      }
      if (!over) timer = window.setTimeout(() => void look(), STATE_EVERY);
    }
    timer = window.setTimeout(() => void look(), STATE_EVERY);
    return () => {
      over = true;
      window.clearTimeout(timer);
    };
  }, [id, live]);

  const act = useCallback(async (gesture: AgentPortalGesture): Promise<boolean> => {
    setError(null);
    try {
      await agentsApi.portals.page.act(id, gesture);
      hurry.current();
      return true;
    } catch (problem) {
      setError(withoutRequest(problem));
      return false;
    }
  }, [id]);

  return { page, picture, lost, error, act };
}
