import './style.css';
import { APP_TITLE } from './app';

const root = document.getElementById('app');
if (root) {
  root.innerHTML = `<main class="placeholder"><h1>${APP_TITLE}</h1><p>脚手架占位，待项目草案与源数据就位后实现。</p></main>`;
}
