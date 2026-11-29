use cima_chirripo::{Climb, ClimbClient, GameError, Record, RunStatus};
use soroban_sdk::{
    testutils::{Address as _, Ledger as _},
    Address, Env, Symbol,
};

#[test]
fn valid_move_refreshes_deadline_but_reads_and_rejected_moves_do_not() {
    let env = Env::default();
    env.mock_all_auths();
    let client = ClimbClient::new(&env, &env.register(Climb, ()));
    let player = Address::generate(&env);
    env.ledger().set_sequence_number(100);
    let run = client.start(&player);
    assert_eq!(run.expires_at_ledger, 820);

    env.ledger().set_sequence_number(819);
    assert_eq!(client.get_run(&player), Some(run.clone()));
    assert_eq!(
        client.try_advance(&player, &Symbol::new(&env, "summit")),
        Err(Ok(GameError::UnknownTrail))
    );
    assert_eq!(client.get_run(&player), Some(run));
    let renewed = client.advance(&player, &Symbol::new(&env, "ridge_entry"));
    assert_eq!(renewed.expires_at_ledger, 1539);
    env.ledger().set_sequence_number(1538);
    assert_eq!(client.get_run(&player), Some(renewed));
    env.ledger().set_sequence_number(1539);
    assert_eq!(client.get_run(&player), None);
    assert_eq!(
        client.try_advance(&player, &Symbol::new(&env, "saddle")),
        Err(Ok(GameError::RunExpired))
    );
    assert_eq!(client.get_run(&player), None);
    assert_eq!(client.get_record(&player), None);
}

#[test]
fn only_winning_sets_a_record_and_a_later_expired_run_preserves_it() {
    let env = Env::default();
    env.mock_all_auths();
    let client = ClimbClient::new(&env, &env.register(Climb, ()));
    let player = Address::generate(&env);
    let other = Address::generate(&env);
    env.ledger().set_sequence_number(100);
    client.start(&player);
    assert_eq!(client.get_record(&player), None);
    for stop in ["wall_foot", "ledge", "upper_wall"] {
        client.advance(&player, &Symbol::new(&env, stop));
    }
    assert_eq!(client.get_record(&player), None);
    client.start(&player);
    for stop in [
        "ridge_entry",
        "saddle",
        "rock_field",
        "lookout",
        "upper_ridge",
        "summit",
    ] {
        client.advance(&player, &Symbol::new(&env, stop));
    }
    assert_eq!(client.get_run(&player).unwrap().status, RunStatus::Won);
    let record = Record {
        moves: 6,
        energy_spent: 8,
    };
    assert_eq!(client.get_record(&player), Some(record.clone()));
    assert_eq!(client.get_record(&other), None);
    let restarted = client.start(&player);
    env.ledger()
        .set_sequence_number(restarted.expires_at_ledger);
    assert_eq!(client.get_run(&player), None);
    assert_eq!(client.get_record(&player), Some(record));
}
