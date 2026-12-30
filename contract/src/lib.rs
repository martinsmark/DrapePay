#![no_std]
use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short, token, Address, BytesN, Env,
};

#[contracttype]
#[derive(Clone)]
pub struct Order {
    pub buyer: Address,
    pub maker: Address,
    pub judge: Address,
    pub asset: Address,
    pub terms: BytesN<32>,
    pub total: i128,
    pub paid: i128,
    pub stage: u32,
    pub funded: bool,
    pub disputed: bool,
    pub refunded: bool,
    pub proof: Option<BytesN<32>>,
}

fn save(e: &Env, o: &Order) {
    e.storage().instance().set(&symbol_short!("order"), o);
    e.storage().instance().extend_ttl(100000, 500000);
}

fn active(e: &Env) -> Order {
    let o = Escrow::read(e.clone());
    assert!(o.funded && !o.refunded && o.stage < 3 && !o.disputed);
    o
}

#[contract]
pub struct Escrow;

#[contractimpl]
impl Escrow {
    pub fn __constructor(
        e: Env,
        buyer: Address,
        maker: Address,
        judge: Address,
        asset: Address,
        terms: BytesN<32>,
        total: i128,
    ) {
        assert!(buyer != maker && buyer != judge && maker != judge);
        assert!(total >= 100 && total <= i128::MAX / 10);
        save(
            &e,
            &Order {
                buyer,
                maker,
                judge,
                asset,
                terms,
                total,
                paid: 0,
                stage: 0,
                funded: false,
                disputed: false,
                refunded: false,
                proof: None,
            },
        );
    }

    pub fn read(e: Env) -> Order {
        e.storage().instance().get(&symbol_short!("order")).unwrap()
    }

    pub fn fund(e: Env) {
        let mut o = Self::read(e.clone());
        o.buyer.require_auth();
        assert!(!o.funded);
        token::Client::new(&e, &o.asset).transfer(
            &o.buyer,
            &e.current_contract_address(),
            &o.total,
        );
        o.funded = true;
        save(&e, &o);
    }

    pub fn submit(e: Env, stage: u32, proof: BytesN<32>) {
        let mut o = active(&e);
        o.maker.require_auth();
        assert!(stage == o.stage && o.proof.is_none());
        o.proof = Some(proof);
        save(&e, &o);
    }

    pub fn approve(e: Env, stage: u32, proof: BytesN<32>) {
        let mut o = active(&e);
        o.buyer.require_auth();
        assert!(stage == o.stage && o.proof == Some(proof));
        let amount = match stage {
            0 => o.total * 3 / 10,
            1 => o.total * 4 / 10,
            _ => o.total - o.paid,
        };
        token::Client::new(&e, &o.asset).transfer(&e.current_contract_address(), &o.maker, &amount);
        o.paid += amount;
        o.stage += 1;
        o.proof = None;
        save(&e, &o);
    }

    pub fn dispute(e: Env, who: Address) {
        let mut o = active(&e);
        assert!(who == o.buyer || who == o.maker);
        who.require_auth();
        o.disputed = true;
        save(&e, &o);
    }

    pub fn resolve(e: Env, refund: bool) {
        let mut o = Self::read(e.clone());
        o.judge.require_auth();
        assert!(o.disputed);
        if refund {
            token::Client::new(&e, &o.asset).transfer(
                &e.current_contract_address(),
                &o.buyer,
                &(o.total - o.paid),
            );
            o.refunded = true;
        }
        o.disputed = false;
        save(&e, &o);
    }
}

#[cfg(test)]
mod test;
