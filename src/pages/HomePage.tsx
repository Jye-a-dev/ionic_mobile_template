import { ImpactStyle } from '@capacitor/haptics';
import { IonContent, IonHeader, IonPage, IonTitle, IonToolbar } from '@ionic/react';
import { useEffect, useState } from 'react';
import { checkApiHealth, getInitialTasks } from '@/features/example/api/example.api';
import { FeatureCard } from '@/features/example/components/FeatureCard';
import { QuickActionsCard } from '@/features/example/components/QuickActionsCard';
import {
  toggleTaskWithFeedback,
  validateAndCreateTask,
} from '@/features/example/services/example.service';
import type { ApiHealthStatus, ExampleTask } from '@/features/example/types/example.types';
import { getPlatformSnapshot, triggerHapticFeedback } from '@/services/capacitor';

export function HomePage() {
  const [tasks, setTasks] = useState<ExampleTask[]>(() => getInitialTasks());
  const [platformLabel, setPlatformLabel] = useState('web');
  const [isNative, setIsNative] = useState(false);
  const [lastHapticStatus, setLastHapticStatus] = useState('Chưa kích hoạt');
  const [health, setHealth] = useState<ApiHealthStatus | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  useEffect(() => {
    void getPlatformSnapshot().then((snapshot) => {
      setPlatformLabel(snapshot.platform);
      setIsNative(snapshot.isNative);
    });
  }, []);

  const handleAddTask = (rawTitle: string): string | null => {
    const result = validateAndCreateTask(rawTitle, 'ui');
    if (!result.ok) {
      return result.error;
    }
    setTasks((prev) => [result.task, ...prev]);
    return null;
  };

  const handleToggleTask = async (taskId: string) => {
    const result = await toggleTaskWithFeedback(tasks, taskId);
    setTasks(result.tasks);
    setLastHapticStatus(
      result.hapticTriggered
        ? 'Đã rung phản hồi (Native Haptics)'
        : 'Web mode: bỏ qua Haptics phần cứng',
    );
  };

  const handleTriggerHaptic = async (style: ImpactStyle) => {
    const triggered = await triggerHapticFeedback(style);
    setLastHapticStatus(
      triggered
        ? 'Đã kích hoạt Haptics ImpactStyle.Medium'
        : 'Web mode: Haptics chỉ chạy trên thiết bị thật / emulator hỗ trợ',
    );
  };

  const handleCheckHealth = async () => {
    setCheckingHealth(true);
    try {
      const status = await checkApiHealth();
      setHealth(status);
    } finally {
      setCheckingHealth(false);
    }
  };

  return (
    <IonPage>
      <IonHeader translucent>
        <IonToolbar>
          <IonTitle>Ionic Mobile Template</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen className="ion-padding">
        <IonHeader collapse="condense">
          <IonToolbar>
            <IonTitle size="large">Ionic Mobile Template</IonTitle>
          </IonToolbar>
        </IonHeader>

        <FeatureCard tasks={tasks} onAddTask={handleAddTask} onToggleTask={handleToggleTask} />

        <QuickActionsCard
          platformLabel={platformLabel}
          isNative={isNative}
          lastHapticStatus={lastHapticStatus}
          health={health}
          checkingHealth={checkingHealth}
          onTriggerHaptic={handleTriggerHaptic}
          onCheckHealth={handleCheckHealth}
        />
      </IonContent>
    </IonPage>
  );
}
