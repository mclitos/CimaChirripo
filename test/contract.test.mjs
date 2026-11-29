import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Account, Address, Keypair, TransactionBuilder, nativeToScVal, scValToNative, xdr } from '@stellar/stellar-sdk';
import { createGame, CONTRACT_ID, PendingMove } from '../src/game.mjs';
import { TESTNET } from '../src/wallet.mjs';

function setup() {
  const signer = Keypair.random();
  const address = signer.publicKey();
  const sent = [];
  const rpc = {
    getAccount: async () => new Account(address, '100'),
    prepareTransaction: async tx => tx,
    sendTransaction: async tx => { sent.push(tx); return { status: 'PENDING', hash: Buffer.from(tx.hash()).toString('hex') }; },
    pollTransaction: async () => ({ status: 'SUCCESS', returnValue: xdr.ScVal.scvMap([
      ['energy', nativeToScVal(7, { type: 'u32' })], ['expires_at_ledger', nativeToScVal(1111, { type: 'u32' })],
      ['position', nativeToScVal('ridge_entry', { type: 'symbol' })],
      ['status', xdr.ScVal.scvVec([nativeToScVal('Active', { type: 'symbol' })])], ['steps', nativeToScVal(1, { type: 'u32' })],
    ].map(([key, val]) => new xdr.ScMapEntry({ key: nativeToScVal(key, { type: 'symbol' }), val }))) }),
    simulateTransaction: async () => ({ id: 'read', latestLedger: 99, events: [], transactionData: {}, result: { retval: xdr.ScVal.scvVoid() } }),
  };
  const sign = async input => {
    const tx = TransactionBuilder.fromXDR(input, TESTNET);
    tx.sign(signer);
    return tx.toXDR();
  };
  return { game: createGame(rpc), rpc, address, sign, sent };
}

test('reads both getters without sending a transaction', async () => {
  const { game, address, sent } = setup();
  assert.deepEqual(await game.load(address), { run: null, record: null });
  assert.equal(sent.length, 0);
});

test('advances using the deployed contract and returns only confirmed state', async () => {
  const { game, address, sign, sent } = setup();
  assert.deepEqual(await game.play(address, 'ridge-entry', sign), {
    energy: 7, expires_at_ledger: 1111, position: 'ridge_entry', status: 'Active', steps: 1,
  });
  assert.equal(sent.length, 1);
  const invoke = sent[0].operations[0].func.invokeContract;
  assert.equal(Address.fromScAddress(invoke.contractAddress).toString(), CONTRACT_ID);
  assert.equal(invoke.functionName.toString(), 'advance');
  assert.equal(scValToNative(invoke.args[1]), 'ridge_entry');
});

test('does not send an unsigned or rejected operation', async () => {
  const { game, address, sent } = setup();
  await assert.rejects(game.play(address, null, async () => { throw new Error('No signature'); }), /No signature/);
  assert.equal(sent.length, 0);
});

test('an unconfirmed submission returns a hash rather than success', async () => {
  const { game, rpc, address, sign, sent } = setup();
  rpc.pollTransaction = async () => ({ status: 'NOT_FOUND' });
  await assert.rejects(game.play(address, null, sign), error => error instanceof PendingMove && /^[a-f0-9]{64}$/.test(error.hash));
  assert.equal(sent.length, 1);
});

test('explains activation for the SDK missing-account error', async () => {
  const { game, rpc, address, sign, sent } = setup();
  rpc.getAccount = async () => { throw new Error(`Account not found: ${address}`); };
  await assert.rejects(game.play(address, null, sign), /Activá tu cuenta con XLM de prueba/);
  assert.equal(sent.length, 0);
});
