import { createPinia } from 'pinia';
import { createApp } from 'vue';
import OptionsPage from './pages/options-page.vue';
import 'ant-design-vue/dist/reset.css';
import './styles/main.css';

createApp(OptionsPage).use(createPinia()).mount('#app');
