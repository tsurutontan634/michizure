// 9-4 の自動操作
import type { SecSolve } from '../../../plat/bot.ts';
import { catchBot, chase, kamiBot, rocketBot, sumoBot } from './pilot2.ts';

export const SOLVE: SecSolve[] = [chase(kamiBot()), chase(kamiBot()), chase(sumoBot()), chase(catchBot('kami')), rocketBot()];
