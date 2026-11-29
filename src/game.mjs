import { Address, BASE_FEE, Contract, Transaction, TransactionBuilder, nativeToScVal, rpc, scValToNative } from '@stellar/stellar-sdk';
import { TESTNET } from './wallet.mjs';

export const CONTRACT_ID = 'CDCTG7OS3W7VVVFYW7QP6VFKEGEO7WN5UQPZL4D5TYUENFHKEPMDPUHM';
export const RPC_URL = 'https://soroban-testnet.stellar.org';

export class PendingMove extends Error {
  constructor(hash, deadline) {
    super('La transacción aún no está confirmada. Verificá su estado antes de volver a jugar.');
    this.hash = hash;
    this.deadline = deadline;
  }
}

const toHex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');

const decodeRun = value => {
  const run = scValToNative(value);
  return run ? { ...run, status: run.status[0] } : null;
};

export function createGame(server = new rpc.Server(RPC_URL, { timeout: 15_000 })) {
  const contract = new Contract(CONTRACT_ID);
  async function transaction(address, method, ...args) {
    const player = new Address(address).toScVal();
    const account = await server.getAccount(address).catch(error => {
      if (error.response?.status === 404 || error.message === `Account not found: ${address}`) {
        throw new Error('Activá tu cuenta con XLM de prueba en Testnet antes de jugar.');
      }
      throw error;
    });
    return new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: TESTNET })
      .addOperation(contract.call(method, player, ...args)).setTimeout(120).build();
  }

  async function read(address, method) {
    const response = await server.simulateTransaction(await transaction(address, method));
    if (!rpc.Api.isSimulationSuccess(response) || !response.result) {
      throw new Error('No se pudo consultar el contrato en Testnet.');
    }
    return response.result.retval;
  }

  async function confirm(hash, deadline) {
    let result;
    try {
      result = await server.pollTransaction(hash, { attempts: 5 });
    } catch {
      throw new PendingMove(hash, deadline);
    }
    if (result.status === 'FAILED') throw new Error('Testnet rechazó la jugada. Actualizá la partida.');
    if (result.status === 'SUCCESS' && result.returnValue) return decodeRun(result.returnValue);
    if (result.status === 'NOT_FOUND' && Number(result.latestLedgerCloseTime) > deadline) {
      throw new Error('La transacción venció sin confirmarse. Actualizá la partida antes de jugar.');
    }
    throw new PendingMove(hash, deadline);
  }

  return {
    async load(address) {
      const [run, record] = await Promise.all([read(address, 'get_run'), read(address, 'get_record')]);
      return { run: decodeRun(run), record: scValToNative(record) ?? null };
    },

    async play(address, destination, sign) {
      const unsigned = destination === null
        ? await transaction(address, 'start')
        : await transaction(address, 'advance', nativeToScVal(destination.replaceAll('-', '_'), { type: 'symbol' }));
      const prepared = await server.prepareTransaction(unsigned);
      const hash = toHex(prepared.hash());
      const signed = TransactionBuilder.fromXDR(await sign(prepared.toXDR(), address), TESTNET);
      if (!(signed instanceof Transaction) || toHex(signed.hash()) !== hash || !signed.signatures.length) {
        throw new Error('Varial no devolvió la transacción preparada con una firma.');
      }
      const deadline = Number(prepared.timeBounds.maxTime);
      let submission;
      try {
        submission = await server.sendTransaction(signed);
      } catch {
        throw new PendingMove(hash, deadline);
      }
      if (submission.status === 'ERROR' || submission.status === 'TRY_AGAIN_LATER') {
        throw new Error('Testnet no aceptó el envío. Actualizá la partida antes de reintentar.');
      }
      return confirm(hash, deadline);
    },
    confirm,
  };
}
