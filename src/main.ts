import { Client } from './game/client.ts';
import { boot } from './game/boot.ts';

declare const __DEV__: boolean;

const client = new Client(document.getElementById('c') as HTMLCanvasElement);
if (__DEV__) (window as any).mzClient = client;
boot(client);
