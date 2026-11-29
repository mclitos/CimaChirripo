import { PendingMove } from './game.mjs';
import { budget, positionName, trailChoices } from './trails.mjs';
import { renderTrailMap } from './trail-map.mjs';

const statusText = {
  Active: 'Elegí el próximo sendero. Varial te pedirá firmar la jugada.',
  Won: '¡Llegaste a la cima!',
  LostEnergy: 'Fin del intento: no te alcanza la energía para seguir.',
  LostMoves: 'Fin del intento: agotaste los movimientos.',
};

export function mountGame(wallet, game) {
  const get = id => document.getElementById(id);
  const [connect, refresh, start, choices] = ['connect', 'refresh', 'start', 'trails'].map(get);
  const [energy, steps, position, hint, recordText, feedback] = ['energy', 'steps', 'position', 'hint', 'record', 'feedback'].map(get);
  const mapPoints = get('map-points');
  let address, run, record, pending;
  let busy = false;
  let loaded = false;

  function render() {
    connect.disabled = busy || Boolean(pending);
    connect.textContent = address ? `Desconectar · ${address.slice(0, 5)}…${address.slice(-4)}` : 'Conectar Varial';
    refresh.hidden = !address;
    refresh.disabled = busy;
    refresh.textContent = pending ? 'Verificar transacción' : 'Actualizar partida';
    start.hidden = !address || !loaded || run?.status === 'Active';
    start.disabled = busy || Boolean(pending);
    start.textContent = run ? 'Reintentar' : 'Iniciar intento';
    energy.textContent = `${run?.energy ?? '—'}/${budget.energy}`;
    steps.textContent = `${run?.steps ?? '—'}/${budget.moves}`;
    position.textContent = positionName(run?.position ?? 'base');
    renderTrailMap(mapPoints, run);
    hint.classList.toggle('victory-notice', run?.status === 'Won');
    hint.classList.toggle('energy-loss-notice', run?.status === 'LostEnergy');
    hint.textContent = run
      ? statusText[run.status]
      : address ? loaded ? 'No hay un intento activo. Podés iniciar uno nuevo.' : 'Actualizá para consultar tu partida.' : 'Conectá Varial en Testnet para comenzar.';
    recordText.textContent = record
      ? `Mejor marca: ${record.moves} movimientos · ${record.energy_spent} de energía`
      : loaded ? 'Mejor marca: sin récord todavía' : 'Mejor marca: —';
    choices.replaceChildren(...trailChoices(run).map(edge => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = `${positionName(edge.to)} · ${edge.energy} de energía`;
      button.disabled = busy || Boolean(pending) || edge.energy > run.energy;
      button.addEventListener('click', () => play(edge.to));
      return button;
    }));
  }

  async function load() {
    ({ run, record } = await game.load(address));
    loaded = true;
  }

  async function action(message, operation) {
    if (busy) return;
    busy = true;
    feedback.textContent = message;
    render();
    try {
      await operation();
      feedback.textContent = '';
    } catch (error) {
      if (error instanceof PendingMove) {
        pending = error;
        feedback.textContent = `${error.message} ID: ${error.hash}`;
      } else {
        feedback.textContent = error instanceof Error ? error.message : 'No se pudo completar la acción.';
      }
    } finally {
      busy = false;
      render();
    }
  }

  function play(destination) {
    if (pending || !address || !loaded) return;
    return action('Esperando firma y confirmación de Testnet…', async () => {
      run = await game.play(address, destination, wallet.sign);
      await load();
    });
  }

  connect.addEventListener('click', () => {
    if (pending) return;
    if (address) {
      address = run = record = undefined;
      loaded = false;
      feedback.textContent = '';
      render();
      return;
    }
    return action('Conectando Varial…', async () => {
      address = await wallet.connect();
      await load();
    });
  });
  refresh.addEventListener('click', () => action('Consultando Testnet…', async () => {
    if (pending) {
      try {
        run = await game.confirm(pending.hash, pending.deadline);
        pending = undefined;
      } catch (error) {
        if (!(error instanceof PendingMove)) { pending = undefined; loaded = false; run = undefined; }
        throw error;
      }
    }
    await load();
  }));
  start.addEventListener('click', () => play(null));
  render();
}
