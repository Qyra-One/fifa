import { App } from './ui/app';
const app = new App(document.getElementById('c') as HTMLCanvasElement); (window as any).APP = app; void app.boot();
