use super::*;
use soroban_sdk::testutils::Address as _;

struct Fixture {
    e: Env,
    id: Address,
    asset: Address,
    buyer: Address,
    maker: Address,
    hash: BytesN<32>,
}

impl Fixture {
    fn new() -> Self {
        let e = Env::default();
        e.mock_all_auths();
        let buyer = Address::generate(&e);
        let maker = Address::generate(&e);
        let judge = Address::generate(&e);
        let asset = e
            .register_stellar_asset_contract_v2(Address::generate(&e))
            .address();
        token::StellarAssetClient::new(&e, &asset).mint(&buyer, &1001);
        let hash = BytesN::from_array(&e, &[7; 32]);
        let id = e.register(Escrow, (&buyer, &maker, &judge, &asset, &hash, &1001_i128));
        Self {
            e,
            id,
            asset,
            buyer,
            maker,
            hash,
        }
    }
    fn client(&self) -> EscrowClient<'_> {
        EscrowClient::new(&self.e, &self.id)
    }
    fn balances(&self, expected: [i128; 3]) {
        let t = token::Client::new(&self.e, &self.asset);
        assert_eq!(
            [
                t.balance(&self.buyer),
                t.balance(&self.id),
                t.balance(&self.maker)
            ],
            expected
        );
    }
}
#[test]
fn releases_and_rounding() {
    let f = Fixture::new();
    let c = f.client();
    c.fund();
    f.balances([0, 1001, 0]);
    for (stage, paid) in [(0, 300), (1, 700), (2, 1001)] {
        c.submit(&stage, &f.hash);
        c.approve(&stage, &f.hash);
        f.balances([0, 1001 - paid, paid]);
        assert!(c.try_approve(&stage, &f.hash).is_err());
    }
    assert!(c.try_dispute(&f.buyer).is_err());
}
#[test]
fn funding_once_only() {
    let f = Fixture::new();
    let c = f.client();
    assert!(c.try_submit(&0, &f.hash).is_err());
    c.fund();
    assert!(c.try_fund().is_err());
    f.balances([0, 1001, 0]);
}
#[test]
fn exact_proof_required() {
    let f = Fixture::new();
    let c = f.client();
    c.fund();
    assert!(c.try_approve(&0, &f.hash).is_err());
    assert!(c.try_submit(&1, &f.hash).is_err());
    c.submit(&0, &f.hash);
    assert!(c.try_submit(&0, &f.hash).is_err());
    assert!(c
        .try_approve(&0, &BytesN::from_array(&f.e, &[1; 32]))
        .is_err());
    assert!(c.try_approve(&1, &f.hash).is_err());
    f.balances([0, 1001, 0]);
}
#[test]
fn freeze_resume_partial_refund() {
    let f = Fixture::new();
    let c = f.client();
    c.fund();
    assert!(c.try_dispute(&Address::generate(&f.e)).is_err());
    c.submit(&0, &f.hash);
    c.dispute(&f.maker);
    assert!(c.try_approve(&0, &f.hash).is_err());
    c.resolve(&false);
    c.approve(&0, &f.hash);
    c.dispute(&f.buyer);
    c.resolve(&true);
    assert!(c.try_resolve(&true).is_err());
    assert!(c.try_submit(&1, &f.hash).is_err());
    f.balances([701, 0, 300]);
}
#[test]
fn signatures_required() {
    let f = Fixture::new();
    let c = f.client();
    assert!(c.mock_auths(&[]).try_fund().is_err());
    c.mock_all_auths().fund();
    assert!(c.mock_auths(&[]).try_submit(&0, &f.hash).is_err());
    c.mock_all_auths().submit(&0, &f.hash);
    assert!(c.mock_auths(&[]).try_approve(&0, &f.hash).is_err());
    c.mock_all_auths().dispute(&f.buyer);
    assert!(c.mock_auths(&[]).try_resolve(&true).is_err());
    f.balances([0, 1001, 0]);
}
