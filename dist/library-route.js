import {libraryPage,loadLibraryArticle} from './design.js';
import {initShuffleBagDemo} from './shufflebag-demo.js';
import {initLootTableDemo} from './loot-table-demo.js';
import {initArmorDemo} from './armor-demo.js';
import {initArmorSurvivalDemo} from './armor-survival-demo.js';
import {initGameFeelDemo} from './game-feel-demo.js';
import {initMatsunoArticle} from './design-matsuno-interactions.js';
import {initMobaScaling} from './moba-scaling-demos.js';
import {gameplaySystems} from './candlesan.js';

export {libraryPage, gameplaySystems};
export function initializeLibrary(main) {
  void loadLibraryArticle(main);
  initShuffleBagDemo(main);
  initLootTableDemo(main);
  initArmorDemo(main);
  initArmorSurvivalDemo(main);
  initGameFeelDemo(main);
  initMatsunoArticle(main);
  initMobaScaling(main);
}
