
import './style.css';
import { Game } from './game.js';

const container = document.getElementById('game-container');

const game = new Game(container);

document.getElementById('start-button').addEventListener('click', () => {
  document.getElementById('start-screen').classList.add('hidden');
  game.start();
});

document.getElementById('restart-button').addEventListener('click', () => {
  document.getElementById('game-over').classList.add('hidden');
  game.restart();
});

window.addEventListener('beforeunload', () => {
  game.dispose();
});
