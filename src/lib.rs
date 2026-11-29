#![no_std]

use soroban_sdk::{contract, contracterror, contractimpl, contracttype, Address, Env, Symbol};

include!(concat!(env!("OUT_DIR"), "/route.rs"));

const RUN_IDLE_LEDGERS: u32 = 720;
const RUN_TTL_TARGET: u32 = 17_280;
const RECORD_TTL_TARGET: u32 = 518_400;

#[contracttype]
enum Key {
    Run(Address),
    Record(Address),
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
    pub expires_at_ledger: u32,
}

impl Run {
    fn is_expired(&self, env: &Env) -> bool {
        self.status == RunStatus::Active && env.ledger().sequence() >= self.expires_at_ledger
    }
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Record {
    pub moves: u32,
    pub energy_spent: u32,
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum GameError {
    NoRun = 1,
    RunFinished = 2,
    UnknownTrail = 3,
    InsufficientEnergy = 4,
    RunExpired = 5,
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
            expires_at_ledger: run_deadline(&env),
        };
        save_run(&env, &Key::Run(player.clone()), &run);
        maintain_record(&env, player, None);
        run
    }

    pub fn advance(env: Env, player: Address, destination: Symbol) -> Result<Run, GameError> {
        player.require_auth();
        let key = Key::Run(player.clone());
        let mut run: Run = env
            .storage()
            .temporary()
            .get(&key)
            .ok_or(GameError::NoRun)?;
        if run.is_expired(&env) {
            return Err(GameError::RunExpired);
        }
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
        if run.status == RunStatus::Active {
            run.expires_at_ledger = run_deadline(&env);
        }
        let record = (run.status == RunStatus::Won).then(|| Record {
            moves: run.steps,
            energy_spent: ENERGY - run.energy,
        });
        maintain_record(&env, player, record);
        save_run(&env, &key, &run);
        Ok(run)
    }

    pub fn get_run(env: Env, player: Address) -> Option<Run> {
        let run: Run = env.storage().temporary().get(&Key::Run(player))?;
        (!run.is_expired(&env)).then_some(run)
    }

    pub fn get_record(env: Env, player: Address) -> Option<Record> {
        env.storage().persistent().get(&Key::Record(player))
    }
}

fn run_deadline(env: &Env) -> u32 {
    env.ledger()
        .sequence()
        .saturating_add(RUN_IDLE_LEDGERS.min(env.storage().max_ttl()))
}

fn save_run(env: &Env, key: &Key, run: &Run) {
    let storage = env.storage().temporary();
    storage.set(key, run);
    let target = RUN_TTL_TARGET.min(env.storage().max_ttl());
    // Keep storage live through the renewed gameplay deadline even under a low network cap.
    storage.extend_ttl(key, target, target);
}

fn maintain_record(env: &Env, player: Address, candidate: Option<Record>) {
    let key = Key::Record(player);
    let storage = env.storage().persistent();
    let current: Option<Record> = storage.get(&key);
    if let Some(record) = candidate.filter(|candidate| {
        current.as_ref().is_none_or(|previous| {
            (candidate.moves, candidate.energy_spent) < (previous.moves, previous.energy_spent)
        })
    }) {
        storage.set(&key, &record);
    } else if current.is_none() {
        return;
    }
    let target = RECORD_TTL_TARGET.min(env.storage().max_ttl());
    storage.extend_ttl(&key, target / 2, target);
}
