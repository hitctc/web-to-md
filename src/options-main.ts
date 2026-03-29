import Antd from 'ant-design-vue';
import { createPinia } from 'pinia';
import { createApp } from 'vue';
import OptionsPage from './pages/options-page.vue';
import 'ant-design-vue/dist/reset.css';
import './styles/main.css';
import { loadUserSettings } from '@/stores/settings-store';
import { applyThemeMode } from '@/services/theme/apply-theme';

// 设置页也要在挂载前先把主题应用上，避免先闪浅色再切深色。
async function bootstrapOptions(): Promise<void> {
  document.body.classList.add('webmd-options-body');

  try {
    const settings = await loadUserSettings();
    applyThemeMode(settings.themeMode);
  } catch {
    applyThemeMode('system');
  }

  createApp(OptionsPage).use(createPinia()).use(Antd).mount('#app');
}

void bootstrapOptions();
