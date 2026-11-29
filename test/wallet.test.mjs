import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWallet, TESTNET } from '../src/wallet.mjs';

function setup() {
  const calls = [];
  const account = 'player';
  const sdk = {
    isConnected: async () => ({ isConnected: true }),
    requestAccess: async () => ({ address: account }),
    getAddress: async () => ({ address: account }),
    getNetworkDetails: async () => ({ networkPassphrase: TESTNET }),
    signTransaction: async (...args) => {
      calls.push(args);
      return { signedTxXdr: 'signed', signerAddress: account };
    },
  };
  return { wallet: createWallet(sdk, address => address === account), account, sdk, calls };
}

test('connects and requests a signature bound to the selected Testnet account', async () => {
  const { wallet, account, calls } = setup();
  assert.equal(await wallet.connect(), account);
  assert.equal(await wallet.sign('unsigned', account), 'signed');
  assert.deepEqual(calls, [['unsigned', { address: account, networkPassphrase: TESTNET }]]);
});

test('blocks both connection and signing on a different network', async () => {
  const { wallet, account, sdk, calls } = setup();
  sdk.getNetworkDetails = async () => ({ networkPassphrase: 'different' });
  await assert.rejects(wallet.connect(), /Testnet/);
  await assert.rejects(wallet.sign('unsigned', account), /Testnet/);
  assert.deepEqual(calls, []);
});

test('blocks a changed account before signing', async () => {
  const { wallet, account, sdk, calls } = setup();
  sdk.getAddress = async () => ({ address: 'another' });
  await assert.rejects(wallet.sign('unsigned', account), /cuenta.*cambió/);
  assert.deepEqual(calls, []);
});

test('does not return a signed transaction after a rejection', async () => {
  const { wallet, account, sdk } = setup();
  sdk.signTransaction = async () => ({ error: { message: 'rejected' } });
  await assert.rejects(wallet.sign('unsigned', account), /firma/);
});
