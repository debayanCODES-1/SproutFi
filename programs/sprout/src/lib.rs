use anchor_lang::prelude::*;
use anchor_spl::token_interface::{self as token, Mint, TokenAccount, TokenInterface, MintTo, Burn, TransferChecked};
declare_id!("E4qWRQewZZJf3UjRXV7eoa5asLnhEa1DYzjF3xpurQQA");

const UNIT:u64 = 1_000_000;
const MIN:u64 = 100*UNIT;
const CAP:u64 = 2_000_000*UNIT;
const LIMIT:u16 = 100;

#[program]
pub mod sprout {
    use super::*;

    pub fn initialize(ctx:Context<Initialize>, reviewer:Pubkey, unlock:i64)->Result<()> {
        let m=&mut ctx.accounts.market;
        m.admin=ctx.accounts.admin.key();
        require!(reviewer!=m.admin && reviewer!=Pubkey::default(),Fault::Invalid);
        m.reviewer=reviewer;
        m.unlock=unlock;
        m.bump=ctx.bumps.market;
        Ok(())
    }

    // A test faucet supplies each enrolled wallet with 1,000 mock dollars once.
    pub fn enroll(ctx:Context<Enroll>)->Result<()> {
        let a=ctx.accounts;
        let m=&a.market;
        a.member.owner=a.user.key();
        a.member.market=m.key();
        let seeds=m.seeds();
        token::mint_to(CpiContext::new_with_signer(a.token_program.to_account_info(),MintTo{
            mint:a.cash.to_account_info(),to:a.balance.to_account_info(),authority:m.to_account_info()
        },&[&seeds]),1000*UNIT)
    }

    pub fn approve(ctx:Context<Approve>, allowed:bool)->Result<()> {
        ctx.accounts.member.allowed=allowed;
        Ok(())
    }

    pub fn pause(ctx:Context<Pause>, paused:bool)->Result<()> {
        ctx.accounts.market.paused=paused;
        Ok(())
    }

    pub fn invest(ctx:Context<Trade>, amount:u64)->Result<()> {
        let a=ctx.accounts;
        require!(a.market.step==0 && amount>=MIN && amount<=CAP-a.market.raised && !a.market.closed,Fault::Invalid);
        a.market.holders=count(a.market.holders,a.shares.amount,0,amount)?;
        a.market.raised+=amount;
        a.market.escrow+=amount;
        a.pay(amount,true)?;
        a.issue(amount,true)
    }

    // Two signers authorize each of four sequential milestone tranches.
    pub fn release(ctx:Context<Govern>, milestone:u8)->Result<()> {
        let a=ctx.accounts;
        let m=&mut a.market;
        require!(!m.closed && !m.paused && milestone==m.step+1 && milestone<=4,Fault::Invalid);
        let amount=m.escrow/(5-milestone) as u64;
        require!(amount>0,Fault::Invalid);
        m.escrow-=amount;
        m.step=milestone;
        a.move_cash(amount,false)
    }

    // Founder contributes test cash and surrenders shares to seed the pool.
    pub fn seed(ctx:Context<Trade>, cash:u64, shares:u64)->Result<()> {
        let a=ctx.accounts;
        require!(a.user.key()==a.market.admin && a.market.x==0 && cash>0 && shares>0
            && !a.market.closed && Clock::get()?.unix_timestamp>=a.market.unlock,Fault::Invalid);
        a.market.holders=count(a.market.holders,a.shares.amount,shares,0)?;
        a.market.x=cash;
        a.market.y=shares;
        a.pay(cash,true)?;
        a.issue(shares,false)
    }

    pub fn swap(ctx:Context<Trade>, buy:bool, input:u64, minimum:u64)->Result<()> {
        let a=ctx.accounts;
        let m=&mut a.market;
        require!(!m.closed && Clock::get()?.unix_timestamp>=m.unlock,Fault::Invalid);
        let output=if buy { quote(m.x,m.y,input)? } else { quote(m.y,m.x,input)? };
        require!(minimum>0 && output>=minimum,Fault::Invalid);
        let (cash,shares)=if buy {(input,output)}else{(output,input)};
        if buy { m.x+=cash; m.y-=shares; } else { m.x-=cash; m.y+=shares; }
        m.holders=count(m.holders,a.shares.amount,if buy{0}else{shares},if buy{shares}else{0})?;
        a.pay(cash,buy)?;
        a.issue(shares,buy)
    }

    // Freeze trading and distribute escrow, pool cash and exit proceeds pro rata.
    pub fn settle(ctx:Context<Govern>, proceeds:u64)->Result<()> {
        let a=ctx.accounts;
        require!(!a.market.closed && !a.market.paused && proceeds>0,Fault::Invalid);
        a.market.closed=true;
        a.move_cash(proceeds,true)
    }

    pub fn redeem(ctx:Context<Trade>)->Result<()> {
        let a=ctx.accounts;
        let amount=a.shares.amount;
        require!(a.market.closed && amount>0,Fault::Invalid);
        let payout=((a.vault.amount as u128 * amount as u128)/a.equity.supply as u128) as u64;
        require!(payout>0,Fault::Invalid);
        a.market.holders-=1;
        a.issue(amount,false)?;
        a.pay(payout,false)
    }
}

fn count(n:u16,old:u64,sold:u64,bought:u64)->Result<u16>{
    require!(sold<=old,Fault::Invalid);
    let next=if old==0 && bought>0 {n+1} else if old>0 && sold==old {n-1} else {n};
    require!(next<=LIMIT,Fault::Full);
    Ok(next)
}
fn quote(x:u64,y:u64,input:u64)->Result<u64>{
    require!(x>0 && y>0 && input>0,Fault::Invalid);
    Ok((y as u128*input as u128/(x as u128+input as u128)) as u64)
}

#[account]
#[derive(InitSpace)]
pub struct Market{
    pub admin:Pubkey,pub reviewer:Pubkey,pub unlock:i64,pub raised:u64,pub escrow:u64,
    pub x:u64,pub y:u64,pub holders:u16,pub step:u8,pub paused:bool,pub closed:bool,pub bump:u8
}
impl Market{
    fn seeds(&self)->[&[u8];3]{[b"market",self.admin.as_ref(),std::slice::from_ref(&self.bump)]}
}
#[account]
#[derive(InitSpace)]
pub struct Member{pub owner:Pubkey,pub market:Pubkey,pub allowed:bool}

#[derive(Accounts)]
pub struct Initialize<'info>{
    #[account(mut)] pub admin:Signer<'info>,
    #[account(init,payer=admin,seeds=[b"market",admin.key().as_ref()],bump,space=8+Market::INIT_SPACE)]
    pub market:Account<'info,Market>,
    #[account(init,payer=admin,seeds=[b"cash",market.key().as_ref()],bump,mint::decimals=6,mint::authority=market,mint::token_program=token_program)]
    pub cash:InterfaceAccount<'info,Mint>,
    #[account(init,payer=admin,seeds=[b"equity",market.key().as_ref()],bump,mint::decimals=6,mint::authority=market,mint::token_program=token_program)]
    pub equity:InterfaceAccount<'info,Mint>,
    #[account(init,payer=admin,seeds=[b"vault",market.key().as_ref()],bump,token::mint=cash,token::authority=market,token::token_program=token_program)]
    pub vault:InterfaceAccount<'info,TokenAccount>,
    #[account(address=anchor_spl::token_2022::ID)] pub token_program:Interface<'info,TokenInterface>,
    pub system_program:Program<'info,System>
}

#[derive(Accounts)]
pub struct Enroll<'info>{
    #[account(mut)] pub user:Signer<'info>,
    pub market:Account<'info,Market>,
    #[account(init,payer=user,seeds=[b"member",market.key().as_ref(),user.key().as_ref()],bump,space=8+Member::INIT_SPACE)]
    pub member:Account<'info,Member>,
    #[account(mut,seeds=[b"cash",market.key().as_ref()],bump)] pub cash:InterfaceAccount<'info,Mint>,
    #[account(seeds=[b"equity",market.key().as_ref()],bump)] pub equity:InterfaceAccount<'info,Mint>,
    #[account(init,payer=user,seeds=[b"balance",market.key().as_ref(),user.key().as_ref()],bump,token::mint=cash,token::authority=user,token::token_program=token_program)]
    pub balance:InterfaceAccount<'info,TokenAccount>,
    #[account(init,payer=user,seeds=[b"shares",market.key().as_ref(),user.key().as_ref()],bump,token::mint=equity,token::authority=market,token::token_program=token_program)]
    pub shares:InterfaceAccount<'info,TokenAccount>,
    #[account(address=anchor_spl::token_2022::ID)] pub token_program:Interface<'info,TokenInterface>,
    pub system_program:Program<'info,System>
}

#[derive(Accounts)]
pub struct Approve<'info>{
    pub admin:Signer<'info>,
    #[account(has_one=admin)] pub market:Account<'info,Market>,
    #[account(mut,has_one=market)] pub member:Account<'info,Member>
}
#[derive(Accounts)]
pub struct Pause<'info>{
    pub admin:Signer<'info>,
    #[account(mut,has_one=admin)] pub market:Account<'info,Market>
}

#[derive(Accounts)]
pub struct Trade<'info>{
    pub user:Signer<'info>,
    #[account(mut,constraint=!market.paused)] pub market:Account<'info,Market>,
    #[account(has_one=market,constraint=member.owner==user.key() && member.allowed)] pub member:Account<'info,Member>,
    #[account(seeds=[b"cash",market.key().as_ref()],bump)] pub cash:InterfaceAccount<'info,Mint>,
    #[account(mut,seeds=[b"equity",market.key().as_ref()],bump)] pub equity:InterfaceAccount<'info,Mint>,
    #[account(mut,seeds=[b"vault",market.key().as_ref()],bump)] pub vault:InterfaceAccount<'info,TokenAccount>,
    #[account(mut,token::mint=cash,token::authority=user)] pub balance:InterfaceAccount<'info,TokenAccount>,
    #[account(mut,seeds=[b"shares",market.key().as_ref(),user.key().as_ref()],bump)] pub shares:InterfaceAccount<'info,TokenAccount>,
    #[account(address=anchor_spl::token_2022::ID)] pub token_program:Interface<'info,TokenInterface>
}

#[derive(Accounts)]
pub struct Govern<'info>{
    pub admin:Signer<'info>,
    pub reviewer:Signer<'info>,
    #[account(mut,has_one=admin,has_one=reviewer)] pub market:Account<'info,Market>,
    #[account(seeds=[b"cash",market.key().as_ref()],bump)] pub cash:InterfaceAccount<'info,Mint>,
    #[account(mut,seeds=[b"vault",market.key().as_ref()],bump)] pub vault:InterfaceAccount<'info,TokenAccount>,
    #[account(mut,token::mint=cash,token::authority=admin)] pub balance:InterfaceAccount<'info,TokenAccount>,
    #[account(address=anchor_spl::token_2022::ID)] pub token_program:Interface<'info,TokenInterface>
}

impl<'info> Trade<'info>{
    fn issue(&self,n:u64,issue:bool)->Result<()>{
        let mint=self.equity.to_account_info();
        let authority=self.market.to_account_info();
        let account=self.shares.to_account_info();
        let program=self.token_program.to_account_info();
        let seeds=self.market.seeds();
        if issue{
            token::mint_to(CpiContext::new_with_signer(program,MintTo{mint,to:account,authority},&[&seeds]),n)
        }else{
            token::burn(CpiContext::new_with_signer(program,Burn{mint,from:account,authority},&[&seeds]),n)
        }
    }
    fn pay(&self,n:u64,deposit:bool)->Result<()>{
        transfer(&self.market,&self.user,&self.cash,&self.balance,&self.vault,&self.token_program,n,deposit)
    }
}
impl<'info> Govern<'info>{
    fn move_cash(&self,n:u64,deposit:bool)->Result<()>{
        transfer(&self.market,&self.admin,&self.cash,&self.balance,&self.vault,&self.token_program,n,deposit)
    }
}
fn transfer<'info>(market:&Account<'info,Market>,user:&Signer<'info>,mint:&InterfaceAccount<'info,Mint>,
    balance:&InterfaceAccount<'info,TokenAccount>,vault:&InterfaceAccount<'info,TokenAccount>,
    program:&Interface<'info,TokenInterface>,amount:u64,deposit:bool)->Result<()>{
    let (from,to,authority)=if deposit{(balance,vault,user.to_account_info())}else{(vault,balance,market.to_account_info())};
    let ix=TransferChecked{from:from.to_account_info(),to:to.to_account_info(),mint:mint.to_account_info(),authority};
    let seeds=market.seeds();
    token::transfer_checked(CpiContext::new_with_signer(program.to_account_info(),ix,&[&seeds]),amount,6)
}

#[error_code]
pub enum Fault{Invalid,Full}

#[cfg(test)]
mod tests{
    use super::*;
    #[test]
    fn caps(){
        assert!(count(100,0,0,1).is_err());
        assert_eq!(count(100,1,0,1).unwrap(),100);
        assert_eq!(count(100,1,1,0).unwrap(),99);
        assert!(count(1,1,2,0).is_err());
    }
    #[test]
    fn rounding(){
        for i in 1..500 {
            let out=quote(120,350,i).unwrap();
            assert!((120+i)*(350-out)>=120*350);
        }
        assert!(quote(0,1,2).is_err());
    }
}
