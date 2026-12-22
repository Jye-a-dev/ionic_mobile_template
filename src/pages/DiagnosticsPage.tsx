import {
  IonBadge,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonPage,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { useEffect, useState } from 'react';
import { env } from '@/config/env';
import { getPlatformSnapshot, type PlatformSnapshot } from '@/services/capacitor';

export function DiagnosticsPage() {
  const [snapshot, setSnapshot] = useState<PlatformSnapshot | null>(null);

  useEffect(() => {
    void getPlatformSnapshot().then(setSnapshot);
  }, []);

  return (
    <IonPage>
      <IonHeader translucent>
        <IonToolbar>
          <IonTitle>Cấu hình & Chẩn đoán</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen className="ion-padding">
        <IonCard>
          <IonCardHeader>
            <IonCardSubtitle>Zod Validated Runtime</IonCardSubtitle>
            <IonCardTitle>Biến môi trường & Capacitor</IonCardTitle>
          </IonCardHeader>
          <IonCardContent>
            <IonList lines="full">
              <IonItem>
                <IonLabel>PORT</IonLabel>
                <IonBadge slot="end" color="primary">
                  {env.PORT}
                </IonBadge>
              </IonItem>
              <IonItem>
                <IonLabel>
                  <h3>APP_URL</h3>
                  <p>{env.APP_URL}</p>
                </IonLabel>
              </IonItem>
              <IonItem>
                <IonLabel>
                  <h3>API_BASE_URL</h3>
                  <p>{env.API_BASE_URL}</p>
                </IonLabel>
              </IonItem>
              <IonItem>
                <IonLabel>Platform</IonLabel>
                <IonNote slot="end">{snapshot?.platform ?? 'loading...'}</IonNote>
              </IonItem>
              <IonItem>
                <IonLabel>App ID / Version</IonLabel>
                <IonNote slot="end">
                  {snapshot?.appInfo
                    ? `${snapshot.appInfo.id} (${snapshot.appInfo.version})`
                    : 'com.template.ionicmobile (web)'}
                </IonNote>
              </IonItem>
            </IonList>
          </IonCardContent>
        </IonCard>
      </IonContent>
    </IonPage>
  );
}
