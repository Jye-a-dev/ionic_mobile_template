import { ImpactStyle } from '@capacitor/haptics';
import {
  IonBadge,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
} from '@ionic/react';
import { pulseOutline, serverOutline } from 'ionicons/icons';
import type { ApiHealthStatus } from '../types/example.types';

interface QuickActionsCardProps {
  platformLabel: string;
  isNative: boolean;
  lastHapticStatus: string;
  health: ApiHealthStatus | null;
  checkingHealth: boolean;
  onTriggerHaptic: (style: ImpactStyle) => Promise<void>;
  onCheckHealth: () => Promise<void>;
}

export function QuickActionsCard({
  platformLabel,
  isNative,
  lastHapticStatus,
  health,
  checkingHealth,
  onTriggerHaptic,
  onCheckHealth,
}: QuickActionsCardProps) {
  return (
    <IonCard>
      <IonCardHeader>
        <IonCardSubtitle>Capacitor 9 Native Bridge</IonCardSubtitle>
        <IonCardTitle>Thiết bị & Kết nối</IonCardTitle>
      </IonCardHeader>
      <IonCardContent>
        <IonList lines="full">
          <IonItem>
            <IonLabel>Nền tảng hiện tại</IonLabel>
            <IonBadge slot="end" color={isNative ? 'success' : 'medium'}>
              {platformLabel} ({isNative ? 'Native' : 'Web'})
            </IonBadge>
          </IonItem>
          <IonItem>
            <IonLabel>
              <h3>Haptics</h3>
              <p>{lastHapticStatus}</p>
            </IonLabel>
            <IonButton
              slot="end"
              fill="outline"
              onClick={() => {
                void onTriggerHaptic(ImpactStyle.Medium);
              }}
            >
              <IonIcon slot="start" icon={pulseOutline} />
              Rung thử
            </IonButton>
          </IonItem>
          <IonItem>
            <IonLabel>
              <h3>API Health</h3>
              <p>{health ? `${health.endpoint} (${health.source})` : 'Chưa kiểm tra'}</p>
            </IonLabel>
            <IonButton
              slot="end"
              fill="solid"
              disabled={checkingHealth}
              onClick={() => {
                void onCheckHealth();
              }}
            >
              <IonIcon slot="start" icon={serverOutline} />
              {checkingHealth ? 'Đang kiểm...' : 'Kiểm tra'}
            </IonButton>
          </IonItem>
        </IonList>
      </IonCardContent>
    </IonCard>
  );
}
