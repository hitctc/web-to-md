import { createPinia } from 'pinia';
import { createApp } from 'vue';
import App from './App.vue';
import 'ant-design-vue/dist/reset.css';
import './styles/main.css';

createApp(App).use(createPinia()).mount('#app');
