import { Client } from './game/client.ts';
import { boot } from './game/boot.ts';

const client = new Client(document.getElementById('c') as HTMLCanvasElement);
boot(client);
