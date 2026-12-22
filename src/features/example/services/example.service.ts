import { ImpactStyle } from '@capacitor/haptics';
import { triggerHapticFeedback } from '@/services/capacitor';
import { createTaskSchema } from '../schemas/example.schema';
import type { ExampleTask } from '../types/example.types';

export function validateAndCreateTask(
  rawTitle: string,
  category: ExampleTask['category'] = 'ui',
): { ok: true; task: ExampleTask } | { ok: false; error: string } {
  const parsed = createTaskSchema.safeParse({ title: rawTitle, category });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ',
    };
  }

  return {
    ok: true,
    task: {
      id: `task-${Date.now()}`,
      title: parsed.data.title,
      category: parsed.data.category,
      completed: false,
    },
  };
}

export async function toggleTaskWithFeedback(
  tasks: ExampleTask[],
  taskId: string,
): Promise<{ tasks: ExampleTask[]; hapticTriggered: boolean }> {
  const hapticTriggered = await triggerHapticFeedback(ImpactStyle.Light);
  return {
    tasks: tasks.map((item) =>
      item.id === taskId ? { ...item, completed: !item.completed } : item,
    ),
    hapticTriggered,
  };
}
