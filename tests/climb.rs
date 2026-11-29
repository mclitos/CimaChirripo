use cima_chirripo::{Climb, ClimbClient, GameError, RunStatus};
use soroban_sdk::{testutils::Address as _, Address, Env, Symbol};

fn node(env: &Env, name: &str) -> Symbol {
    Symbol::new(env, name)
}

#[test]
fn ridge_reaches_summit_with_zero_energy() {
    let env = Env::default();
    env.mock_all_auths();
    let client = ClimbClient::new(&env, &env.register(Climb, ()));
    let player = Address::generate(&env);
    let initial = client.start(&player);
    assert_eq!(
        (initial.steps, initial.energy, initial.status),
        (0, 8, RunStatus::Active)
    );
    for stop in [
        "ridge_entry",
        "saddle",
        "rock_field",
        "lookout",
        "upper_ridge",
        "summit",
    ] {
        client.advance(&player, &node(&env, stop));
    }
    let run = client.get_run(&player).unwrap();
    assert_eq!(
        (run.position, run.steps, run.energy, run.status),
        (node(&env, "summit"), 6, 0, RunStatus::Won)
    );
}

#[test]
fn wall_ends_when_no_remaining_move_is_affordable() {
    let env = Env::default();
    env.mock_all_auths();
    let client = ClimbClient::new(&env, &env.register(Climb, ()));
    let player = Address::generate(&env);
    client.start(&player);
    for stop in ["wall_foot", "ledge", "upper_wall"] {
        client.advance(&player, &node(&env, stop));
    }
    let run = client.get_run(&player).unwrap();
    assert_eq!(
        (run.steps, run.energy, run.status),
        (3, 1, RunStatus::LostEnergy)
    );
    assert_eq!(
        client.try_advance(&player, &node(&env, "summit")),
        Err(Ok(GameError::RunFinished))
    );
    assert_eq!(client.get_run(&player), Some(run));
}

#[test]
fn forest_ends_on_move_seven_before_the_summit() {
    let env = Env::default();
    env.mock_all_auths();
    let client = ClimbClient::new(&env, &env.register(Climb, ()));
    let player = Address::generate(&env);
    client.start(&player);
    for stop in [
        "forest_entry",
        "creek",
        "oak_grove",
        "boardwalk",
        "clearing",
        "meadow",
        "upper_forest",
    ] {
        client.advance(&player, &node(&env, stop));
    }
    let run = client.get_run(&player).unwrap();
    assert_eq!(
        (run.position, run.steps, run.energy, run.status),
        (node(&env, "upper_forest"), 7, 3, RunStatus::LostMoves)
    );
}

#[test]
fn jumping_to_a_nonadjacent_node_changes_nothing() {
    let env = Env::default();
    env.mock_all_auths();
    let client = ClimbClient::new(&env, &env.register(Climb, ()));
    let player = Address::generate(&env);
    let initial = client.start(&player);
    assert_eq!(
        client.try_advance(&player, &node(&env, "summit")),
        Err(Ok(GameError::UnknownTrail))
    );
    assert_eq!(client.get_run(&player), Some(initial));
}

#[test]
fn starting_and_advancing_require_the_players_authorization() {
    let env = Env::default();
    let client = ClimbClient::new(&env, &env.register(Climb, ()));
    let player = Address::generate(&env);
    assert!(client.try_start(&player).is_err());
    assert_eq!(client.get_run(&player), None);
    let initial = client.mock_all_auths().start(&player);
    assert!(client
        .try_advance(&player, &node(&env, "ridge_entry"))
        .is_err());
    assert_eq!(client.get_run(&player), Some(initial));
}
