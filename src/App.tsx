import {
  IonApp,
  IonIcon,
  IonLabel,
  IonRouterOutlet,
  IonTabBar,
  IonTabButton,
  IonTabs,
  setupIonicReact,
} from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { homeOutline, pulseOutline } from 'ionicons/icons';
import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { DiagnosticsPage } from '@/pages/DiagnosticsPage';
import { HomePage } from '@/pages/HomePage';
import { configureNativeStatusBar } from '@/services/capacitor';

setupIonicReact();

export function App() {
  useEffect(() => {
    const prefersDark =
      typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
    void configureNativeStatusBar(prefersDark);
  }, []);

  return (
    <IonApp>
      <IonReactRouter>
        <IonTabs>
          <IonRouterOutlet>
            <Routes>
              <Route path="/home" element={<HomePage />} />
              <Route path="/diagnostics" element={<DiagnosticsPage />} />
              <Route path="/" element={<Navigate to="/home" replace />} />
            </Routes>
          </IonRouterOutlet>

          <IonTabBar slot="bottom">
            <IonTabButton tab="home" href="/home">
              <IonIcon aria-hidden="true" icon={homeOutline} />
              <IonLabel>Trang chủ</IonLabel>
            </IonTabButton>
            <IonTabButton tab="diagnostics" href="/diagnostics">
              <IonIcon aria-hidden="true" icon={pulseOutline} />
              <IonLabel>Chẩn đoán</IonLabel>
            </IonTabButton>
          </IonTabBar>
        </IonTabs>
      </IonReactRouter>
    </IonApp>
  );
}

export default App;
