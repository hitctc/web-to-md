import Antd from 'ant-design-vue';
import { createPinia } from 'pinia';
import { createApp } from 'vue';
import OptionsPage from './pages/options-page.vue';
import 'ant-design-vue/dist/reset.css';
import './styles/main.css';

// options 页后续也会继续使用 Ant Design Vue，入口一起补注册能避免页面行为前后不一致。
createApp(OptionsPage).use(createPinia()).use(Antd).mount('#app');
