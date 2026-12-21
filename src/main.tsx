import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { isNativeAndroidApk } from './lib/androidBridge';
import './index.css';

if (!isNativeAndroidApk()) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(<App />);
