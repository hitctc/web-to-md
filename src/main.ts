import Antd from 'ant-design-vue';
import { createPinia } from 'pinia';
import { createApp } from 'vue';
import App from './App.vue';
import 'ant-design-vue/dist/reset.css';
import './styles/main.css';
import { loadUserSettings } from '@/stores/settings-store';
import { applyThemeMode } from '@/services/theme/apply-theme';

// popup 是独立宿主页，先把根尺寸和主题挂到 body/html，再挂 Vue 应用更稳。
async function bootstrapPopup(): Promise<void> {
  document.body.classList.add('webmd-popup-body');
  document.documentElement.classList.add('webmd-popup-document');

  try {
    const settings = await loadUserSettings();
    applyThemeMode(settings.themeMode);
  } catch {
    applyThemeMode('system');
  }

  createApp(App).use(createPinia()).use(Antd).mount('#app');
}

void bootstrapPopup();
