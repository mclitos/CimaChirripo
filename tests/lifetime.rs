use cima_chirripo::{Climb, ClimbClient, GameError, Record, RunStatus};
use soroban_sdk::{
    testutils::{
        storage::{Persistent as _, Temporary as _},
        Address as _, Ledger as _,
    },
    Address, Env, Symbol,
};

#[derive(Clone)]
#[soroban_sdk::contracttype]
enum StorageKey {
    Run(Address),
    Record(Address),
}

#[test]
fn valid_move_refreshes_deadline_but_reads_and_rejected_moves_do_not() {
    let env = Env::default();
    env.mock_all_auths();
    let registered_id = env.register(Climb, ());
    let client = ClimbClient::new(&env, &registered_id);
    let player = Address::generate(&env);
    env.ledger().set_sequence_number(100);
    let run = client.start(&player);
    assert_eq!(run.expires_at_ledger, 820);
    let run_key = StorageKey::Run(player.clone());
    assert_eq!(
        env.as_contract(&registered_id, || env
            .storage()
            .temporary()
            .get_ttl(&run_key)),
        17_280
    );

    env.ledger().set_sequence_number(819);
    assert_eq!(client.get_run(&player), Some(run.clone()));
    let ttl_before_read = env.as_contract(&registered_id, || {
        env.storage().temporary().get_ttl(&run_key)
    });
    assert_eq!(ttl_before_read, 17_280 - (819 - 100));
    let ttl_before_rejection = ttl_before_read;
    assert_eq!(
        client.try_advance(&player, &Symbol::new(&env, "summit")),
        Err(Ok(GameError::UnknownTrail))
    );
    assert_eq!(client.get_run(&player), Some(run.clone()));
    assert_eq!(
        env.as_contract(&registered_id, || env
            .storage()
            .temporary()
            .get_ttl(&run_key)),
        ttl_before_rejection
    );
    let renewed = client.advance(&player, &Symbol::new(&env, "ridge_entry"));
    assert_eq!(renewed.expires_at_ledger, 1539);
    assert_eq!(
        env.as_contract(&registered_id, || env
            .storage()
            .temporary()
            .get_ttl(&run_key)),
        17_280
    );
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
    let registered_id = env.register(Climb, ());
    let client = ClimbClient::new(&env, &registered_id);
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
    let record_key = StorageKey::Record(player.clone());
    let record_ttl = || {
        env.as_contract(&registered_id, || {
            env.storage().persistent().get_ttl(&record_key)
        })
    };
    let target = 518_400;
    let threshold = target / 2;
    assert_eq!(record_ttl(), target);
    env.ledger()
        .set_sequence_number(100 + target - threshold - 1);
    client.start(&player);
    assert_eq!(record_ttl(), threshold + 1);
    env.ledger()
        .set_sequence_number(100 + target - threshold + 1);
    assert_eq!(client.get_record(&player), Some(record.clone()));
    assert_eq!(record_ttl(), threshold - 1);
    client.start(&player);
    assert_eq!(record_ttl(), target);
    assert_eq!(client.get_record(&player), Some(record.clone()));
    assert_eq!(client.get_record(&other), None);
    let restarted = client.start(&player);
    env.ledger()
        .set_sequence_number(restarted.expires_at_ledger);
    assert_eq!(client.get_run(&player), None);
    assert_eq!(client.get_record(&player), Some(record));
}

#[test]
fn low_network_ttl_cap_limits_run_and_record_lifetimes() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_min_temp_entry_ttl(100);
    env.ledger().set_min_persistent_entry_ttl(100);
    env.ledger().set_max_entry_ttl(1_000);
    let registered_id = env.register(Climb, ());
    let client = ClimbClient::new(&env, &registered_id);
    let player = Address::generate(&env);
    env.ledger().set_sequence_number(100);

    let run = client.start(&player);
    let run_key = StorageKey::Run(player.clone());
    assert_eq!(run.expires_at_ledger, 820);
    assert_eq!(
        env.as_contract(&registered_id, || env
            .storage()
            .temporary()
            .get_ttl(&run_key)),
        1_000
    );
    env.ledger().set_sequence_number(200);
    assert_eq!(
        env.as_contract(&registered_id, || env
            .storage()
            .temporary()
            .get_ttl(&run_key)),
        900
    );
    client.advance(&player, &Symbol::new(&env, "ridge_entry"));
    assert_eq!(
        env.as_contract(&registered_id, || env
            .storage()
            .temporary()
            .get_ttl(&run_key)),
        1_000
    );
    for stop in ["saddle", "rock_field", "lookout", "upper_ridge", "summit"] {
        client.advance(&player, &Symbol::new(&env, stop));
    }
    let record_key = StorageKey::Record(player);
    assert_eq!(
        env.as_contract(&registered_id, || env
            .storage()
            .persistent()
            .get_ttl(&record_key)),
        1_000
    );
}
