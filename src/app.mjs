import { StrKey } from '@stellar/stellar-sdk';
import * as varial from '@stellar/varial-sdk';
import { createGame } from './game.mjs';
import { mountGame } from './game-ui.mjs';
import { createWallet } from './wallet.mjs';

mountGame(createWallet(varial, StrKey.isValidEd25519PublicKey), createGame());
