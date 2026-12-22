export interface ExampleTask {
  id: string;
  title: string;
  category: 'ui' | 'native' | 'network';
  completed: boolean;
}

export interface ApiHealthStatus {
  reachable: boolean;
  source: 'remote' | 'fallback';
  endpoint: string;
  checkedAt: string;
}
