export const TESTNET = 'Test SDF Network ; September 2015';

export function createWallet(sdk, isAddress) {
  async function checkNetwork() {
    const network = await sdk.getNetworkDetails();
    if (network.error || network.networkPassphrase !== TESTNET) {
      throw new Error('Seleccioná Testnet en Varial y volvé a conectar.');
    }
  }

  return {
    async connect() {
      const connection = await sdk.isConnected();
      if (connection.error || !connection.isConnected) {
        throw new Error('Instalá o desbloqueá Varial para conectar la wallet.');
      }
      const access = await sdk.requestAccess();
      if (access.error || !isAddress(access.address)) {
        throw new Error('No se autorizó la conexión con Varial.');
      }
      await checkNetwork();
      return access.address;
    },

    async sign(xdr, address) {
      const current = await sdk.getAddress();
      if (current.error || current.address !== address) {
        throw new Error('La cuenta cambió o está bloqueada. Volvé a conectar.');
      }
      await checkNetwork();
      const signed = await sdk.signTransaction(xdr, { address, networkPassphrase: TESTNET });
      if (signed.error || !signed.signedTxXdr || signed.signerAddress !== address) {
        throw new Error('Varial no completó la firma con la cuenta conectada.');
      }
      return signed.signedTxXdr;
    },
  };
}
