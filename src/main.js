import './style.css';
import { Game } from './game.js';

const startScreen = document.querySelector('#start-screen');
const gameOverScreen = document.querySelector('#game-over-screen');
const startButton = document.querySelector('#start-button');
const restartButton = document.querySelector('#restart-button');

const game = new Game({
  container: document.querySelector('#game-canvas'),
  onGameOver(score) {
    document.querySelector('#final-score').textContent =
      String(score).padStart(6, '0');

    gameOverScreen.classList.remove('hidden');
  }
});

startButton.addEventListener('click', () => {
  startScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  game.start();
});

restartButton.addEventListener('click', () => {
  gameOverScreen.classList.add('hidden');
  game.start();
});

window.addEventListener('beforeunload', () => {
  game.destroy();
});
