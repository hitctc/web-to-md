import Antd from 'ant-design-vue';
import { createPinia } from 'pinia';
import { createApp } from 'vue';
import App from './App.vue';
import 'ant-design-vue/dist/reset.css';
import './styles/main.css';

// popup 里直接用了 a-button / a-select，入口要显式注册 Ant Design Vue 才能让交互组件真正工作。
createApp(App).use(createPinia()).use(Antd).mount('#app');
