#![no_std]

use soroban_sdk::{contract, contracterror, contractimpl, contracttype, Address, Env, Symbol};

include!(concat!(env!("OUT_DIR"), "/route.rs"));

#[contracttype]
enum Key {
    Run(Address),
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum RunStatus {
    Active,
    Won,
    LostEnergy,
    LostMoves,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Run {
    pub position: Symbol,
    pub steps: u32,
    pub energy: u32,
    pub status: RunStatus,
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum GameError {
    NoRun = 1,
    RunFinished = 2,
    UnknownTrail = 3,
    InsufficientEnergy = 4,
}

#[contract]
pub struct Climb;

#[contractimpl]
impl Climb {
    pub fn start(env: Env, player: Address) -> Run {
        player.require_auth();
        let run = Run {
            position: Symbol::new(&env, START),
            steps: 0,
            energy: ENERGY,
            status: RunStatus::Active,
        };
        env.storage().temporary().set(&Key::Run(player), &run);
        run
    }

    pub fn advance(env: Env, player: Address, destination: Symbol) -> Result<Run, GameError> {
        player.require_auth();
        let key = Key::Run(player);
        let storage = env.storage().temporary();
        let mut run: Run = storage.get(&key).ok_or(GameError::NoRun)?;
        if run.status != RunStatus::Active {
            return Err(GameError::RunFinished);
        }

        let cost = EDGES
            .iter()
            .find(|&&(from, to, _)| {
                run.position == Symbol::new(&env, from) && destination == Symbol::new(&env, to)
            })
            .map(|&(_, _, cost)| cost)
            .ok_or(GameError::UnknownTrail)?;
        run.energy = run
            .energy
            .checked_sub(cost)
            .ok_or(GameError::InsufficientEnergy)?;
        run.steps += 1;
        run.position = destination;
        run.status = if run.position == Symbol::new(&env, SUMMIT) {
            RunStatus::Won
        } else if run.steps == MAX_MOVES {
            RunStatus::LostMoves
        } else if EDGES
            .iter()
            .any(|&(from, _, cost)| cost <= run.energy && run.position == Symbol::new(&env, from))
        {
            RunStatus::Active
        } else {
            RunStatus::LostEnergy
        };
        storage.set(&key, &run);
        Ok(run)
    }

    pub fn get_run(env: Env, player: Address) -> Option<Run> {
        env.storage().temporary().get(&Key::Run(player))
    }
}
