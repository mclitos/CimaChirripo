#!/usr/bin/env python3
"""Exercise the mounted game UI with a simulated wallet and persisted game."""
import argparse
import re
import shutil
from contextlib import ExitStack

from playwright.sync_api import expect, sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=5173, help='Port of the running local Vite server')
    args = parser.parse_args()
    with ExitStack() as resources:
        playwright = resources.enter_context(sync_playwright())
        browser = playwright.chromium.launch(executable_path=shutil.which('google-chrome'))
        resources.callback(browser.close)
        page = browser.new_page()
        page.set_default_timeout(6000)
        page.goto(f'http://127.0.0.1:{args.port}/')
        # Replace main so app.mjs listeners are removed; import and mount the real UI module.
        page.evaluate("""async () => {
          const old = document.querySelector('main');
          old.replaceWith(old.cloneNode(true));
          const { mountGame } = await import('/src/game-ui.mjs');
          const address = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';
          const state = () => JSON.parse(sessionStorage.getItem('fake-game') || '{"run":null,"record":null}');
          const save = value => sessionStorage.setItem('fake-game', JSON.stringify(value));
          const game = {
            async load() { return state(); },
            async play(_address, destination, sign) {
              await sign('simulated-transaction', _address);
              const data = state();
              if (destination === null) data.run = {status:'Active', position:'base', energy:8, steps:0};
              else {
                const costs = {'ridge-entry':1, saddle:2, 'rock-field':1, lookout:1, 'upper-ridge':2, summit:1};
                data.run.position = destination;
                data.run.energy -= costs[destination]; data.run.steps++;
                if (destination === 'summit') { data.run.status = 'Won'; data.record = {moves:data.run.steps, energy_spent:8-data.run.energy}; }
              }
              save(data); return data.run;
            }, async confirm() { return state().run; }
          };
          mountGame({async connect(){return address;}, async sign(){return 'simulated-signature';}}, game);
        }""")
        page.get_by_role("button", name="Conectar Varial").click()
        page.get_by_role("button", name="Iniciar intento").click()
        for name in ["Cresta", "Collado", "Pedregal", "Mirador", "Cresta alta", "Cima del Chirripó"]:
            page.get_by_role('button', name=re.compile(rf'^{re.escape(name)} ·')).click()
        expect(page.locator('#hint')).to_have_text('¡Llegaste a la cima!')
        expect(page.locator('#record')).to_have_text('Mejor marca: 6 movimientos · 8 de energía')
        assert page.get_by_role("button", name="Desconectar").is_visible()
        page.get_by_role("button", name="Desconectar").click()
        page.reload(wait_until="networkidle")
        # The fixture lives in sessionStorage, then the real mount re-reads it on reconnect.
        page.evaluate("""async () => {
          const old = document.querySelector('main'); old.replaceWith(old.cloneNode(true));
          const { mountGame } = await import('/src/game-ui.mjs');
          const data = JSON.parse(sessionStorage.getItem('fake-game'));
          mountGame({async connect(){return 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';}, async sign(){throw Error('unexpected signature');}}, {
            async load(){return data;}, async play(){throw Error('unexpected play');}, async confirm(){return data.run;}
          });
        }""")
        page.get_by_role("button", name="Conectar Varial").click()
        expect(page.locator('#record')).to_have_text('Mejor marca: 6 movimientos · 8 de energía')
        expect(page.locator('#hint')).to_have_text('¡Llegaste a la cima!')
    print('PASS: simulated connection, signed plays, victory and record after reload')


if __name__ == "__main__":
    main()
