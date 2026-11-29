import { showFirstStep } from './preview.mjs';

const energy = document.querySelector('#energy');
const steps = document.querySelector('#steps');
const position = document.querySelector('#position');
const feedback = document.querySelector('#feedback');

for (const button of document.querySelectorAll('[data-trail]')) {
  button.addEventListener('click', () => {
    const preview = showFirstStep(button.dataset.trail);
    energy.textContent = `${preview.remaining}/8`;
    steps.textContent = `${preview.steps}/7`;
    position.textContent = preview.position;
    feedback.textContent = `Primer movimiento por ${preview.position}. Quedan ${preview.remaining} puntos de energía.`;
  });
}
