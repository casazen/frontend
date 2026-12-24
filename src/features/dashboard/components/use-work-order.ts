import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hostAutomationsApi } from '@/api/host-automations.api';
import { useUiStore } from '@/store/ui-store';
import { FIXED_LEVELS, levelOrder, type WorkLevel } from '../lib/card-model';

const KEY = ['today-order'];
type Saved = { order: string[] | null };

/** The order of the groups, kept with the person on the server. The one an earlier version left on this device is moved there once, unless the person already has one. */
export function useWorkOrder(viewKey: string | null | undefined, enabled = true) {
  const client = useQueryClient();
  const local = useUiStore((state) => (viewKey ? state.workspaceViews[viewKey]?.workOrder : undefined));
  const updateView = useUiStore((state) => state.updateWorkspaceView);
  const saved = useQuery({ queryKey: KEY, queryFn: hostAutomationsApi.todayOrder, enabled, staleTime: 60_000 });
  const { mutate, isError, isPending } = useMutation({
    mutationFn: (order: readonly WorkLevel[]) => hostAutomationsApi.saveTodayOrder(order.slice(FIXED_LEVELS)),
    onMutate: async (order) => {
      await client.cancelQueries({ queryKey: KEY });
      const before = client.getQueryData<Saved>(KEY);
      client.setQueryData<Saved>(KEY, { order: order.slice(FIXED_LEVELS) });
      return { before };
    },
    onError: (_error, _order, context) => client.setQueryData(KEY, context?.before),
  });
  // A refused move is not repeated at every render: the order of this device stays until the next visit.
  const moved = useRef(false);
  const answered = saved.isSuccess;
  const onServer = saved.data?.order ?? null;

  useEffect(() => {
    if (!viewKey || !local?.length || !answered || isPending) return;
    const drop = () => updateView(viewKey, (view) => ({ ...view, workOrder: undefined }));
    if (onServer) drop();
    else if (!moved.current) {
      moved.current = true;
      mutate(levelOrder(local));
    }
  }, [viewKey, local, answered, onServer, isPending, mutate, updateView]);

  return {
    order: levelOrder(onServer ?? local),
    // Without the answer of the server a change would overwrite an order made on another device.
    ready: answered,
    failed: isError,
    save: (order: readonly WorkLevel[] | undefined) => mutate(order ?? levelOrder(undefined)),
  };
}
