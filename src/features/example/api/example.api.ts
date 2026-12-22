import { env } from '@/config/env';
import type { ApiHealthStatus, ExampleTask } from '../types/example.types';

const INITIAL_TASKS: ExampleTask[] = [
  {
    id: 'ionic-9-ui',
    title: 'Ionic Framework 9 Components & Tabs',
    category: 'ui',
    completed: true,
  },
  {
    id: 'cap-haptics',
    title: 'Capacitor 9 Haptics & StatusBar Bridge',
    category: 'native',
    completed: false,
  },
  {
    id: 'zod-env',
    title: 'Fail-fast Zod Env & Typed API Client',
    category: 'network',
    completed: true,
  },
];

export function getInitialTasks(): ExampleTask[] {
  return INITIAL_TASKS.map((task) => ({ ...task }));
}

export async function checkApiHealth(): Promise<ApiHealthStatus> {
  const endpoint = `${env.API_BASE_URL.replace(/\/$/, '')}/health`;
  const checkedAt = new Date().toISOString();

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    const response = await fetch(endpoint, { signal: controller.signal });
    clearTimeout(timeout);

    return {
      reachable: response.ok,
      source: 'remote',
      endpoint,
      checkedAt,
    };
  } catch {
    return {
      reachable: false,
      source: 'fallback',
      endpoint,
      checkedAt,
    };
  }
}
