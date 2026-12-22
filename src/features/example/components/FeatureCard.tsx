import {
  IonBadge,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonCheckbox,
  IonInput,
  IonItem,
  IonList,
  IonText,
} from '@ionic/react';
import { useState } from 'react';
import type { ExampleTask } from '../types/example.types';

interface FeatureCardProps {
  tasks: ExampleTask[];
  onAddTask: (title: string) => string | null;
  onToggleTask: (taskId: string) => Promise<void>;
}

const CATEGORY_COLOR: Record<ExampleTask['category'], 'primary' | 'secondary' | 'tertiary'> = {
  ui: 'primary',
  native: 'secondary',
  network: 'tertiary',
};

export function FeatureCard({ tasks, onAddTask, onToggleTask }: FeatureCardProps) {
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = () => {
    const validationError = onAddTask(title);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setTitle('');
  };

  return (
    <IonCard>
      <IonCardHeader>
        <IonCardSubtitle>Feature-Based Hybrid + Zod</IonCardSubtitle>
        <IonCardTitle>Ionic 9 Checklist</IonCardTitle>
      </IonCardHeader>
      <IonCardContent>
        <IonItem lines="inset">
          <IonInput
            label="Task mới"
            labelPlacement="floating"
            placeholder="Ví dụ: Kiểm tra Dark Mode"
            value={title}
            onIonInput={(event) => {
              setTitle(String(event.detail.value ?? ''));
              if (error) setError(null);
            }}
          />
          <IonButton slot="end" size="default" onClick={handleSubmit}>
            Thêm
          </IonButton>
        </IonItem>

        {error && (
          <IonText color="danger">
            <p className="ion-padding-horizontal ion-padding-top">{error}</p>
          </IonText>
        )}

        <IonList inset>
          {tasks.map((task) => (
            <IonItem key={task.id}>
              <IonCheckbox
                checked={task.completed}
                onIonChange={() => {
                  void onToggleTask(task.id);
                }}
                labelPlacement="end"
              >
                <span
                  style={{
                    textDecoration: task.completed ? 'line-through' : 'none',
                  }}
                >
                  {task.title}
                </span>
              </IonCheckbox>
              <IonBadge slot="end" color={CATEGORY_COLOR[task.category]}>
                {task.category}
              </IonBadge>
            </IonItem>
          ))}
        </IonList>
      </IonCardContent>
    </IonCard>
  );
}
