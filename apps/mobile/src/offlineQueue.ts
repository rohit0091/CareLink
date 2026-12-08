export interface OfflineAction {
  id: string;
  path: string;
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  createdAt: string;
}

export function enqueueOfflineAction(
  queue: OfflineAction[],
  action: Omit<OfflineAction, "createdAt">
): OfflineAction[] {
  return [...queue, { ...action, createdAt: new Date().toISOString() }];
}

export async function flushOfflineQueue(
  queue: OfflineAction[],
  sender: (action: OfflineAction) => Promise<boolean>
): Promise<{ synced: number; remaining: OfflineAction[] }> {
  const remaining: OfflineAction[] = [];
  let synced = 0;
  for (const item of queue) {
    const ok = await sender(item);
    if (ok) synced += 1;
    else remaining.push(item);
  }
  return { synced, remaining };
}
