'use strict';
/* What really happens: small functions in seven languages that were run with 0 to 3, and in which order they called the others. test-sequences.js holds what turns.js says
   against that. `code` is the file as it was run; `ran` has for each go0, go1, ... the orders that were seen. */
module.exports = {
  rs: {file: "rs/main.rs", code: `#![allow(warnings)]
use std::cell::RefCell;
thread_local!{ static LOG: RefCell<Vec<String>> = RefCell::new(vec![]); }
fn put(s: &str) { LOG.with(|l| l.borrow_mut().push(s.into())); }
fn t(n: u32) -> Option<u32> { put("t"); if n > 1 { Some(n) } else { None } }
fn t2(n: u32) -> Option<u32> { put("t2"); Some(n) }
fn u(n: u32) -> u32 { put("u"); n }
fn v(n: u32) -> u32 { put("v"); n }
fn w(n: u32) -> u32 { put("w"); n }
struct S { a: u32, b: u32 }
fn go0(n: u32) {
    let p = t(1).map(|x| u(x)); v(1);
}
fn go1(n: u32) {
    let p = t(1).filter(|x| u(*x) > 1).map(|x| v(x)); w(1);
}
fn go2(n: u32) {
    let p = t(1).ok_or_else(|| u(1)); v(1);
}
fn go3(n: u32) {
    let p = t(1).or_else(|| { u(1); None }); v(1);
}
fn go4(n: u32) {
    let p = t(1).map_or(u(1), |x| v(x)); w(1);
}
fn go5(n: u32) {
    let p = t(1).map_or_else(|| u(1), |x| v(x)); w(1);
}
fn go6(n: u32) {
    let p = t(1).unwrap_or(u(1)); v(1);
}
fn go7(n: u32) {
    let p = t(1).is_some_and(|x| u(x) > 9); v(1);
}
fn go8(n: u32) {
    let p = t(1).zip(t2(1)).map(|(a, _)| u(a)); v(1);
}
fn go9(n: u32) {
    let p: Vec<u32> = (0..n).map(|x| u(x)).collect(); v(1);
}
fn go10(n: u32) {
    let p = (0..n).map(|x| u(x)); v(1); let q: u32 = p.sum();
}
fn go11(n: u32) {
    let p = (0..n).take(1).map(|x| u(x)); v(1); let q: u32 = p.sum();
}
fn go12(n: u32) {
    for x in (0..n).rev().map(|x| u(x)) { v(x); } w(1);
}
fn go13(n: u32) {
    let mut it = (0..n).map(|x| u(x)); v(1); it.next(); w(1);
}
fn go14(n: u32) {
    let p = (0..n).any(|x| u(x) > 0); v(1);
}
fn go15(n: u32) {
    let p = (0..n).fold(0, |a, x| a + u(x)); v(1);
}
fn go16(n: u32) {
    let p = vec![u(1), v(1)]; w(1);
}
fn go17(n: u32) {
    println!("{}", u(v(1))); w(1);
}
fn go18(n: u32) {
    assert!(u(1) < 99, "{}", v(1)); w(1);
}
fn go19(n: u32) {
    debug_assert!(u(1) < 99); w(1);
}
fn go20(n: u32) {
    let p = if u(n) > 1 { v(1) } else { w(1) };
}
fn go21(n: u32) {
    let p = u(n) > 1 && v(1) > 0; w(1);
}
fn go22(n: u32) {
    let p = u(n) > 1 || v(1) > 0; w(1);
}
fn go23(n: u32) {
    let Some(x) = t(n) else { u(1); return; }; v(x);
}
fn go24(n: u32) {
    if let Some(x) = t(n) { u(x); } else { v(1); } w(1);
}
fn go25(n: u32) {
    while let Some(_) = t(n) { u(1); break; } v(1);
}
fn go26(n: u32) {
    match t(n) { Some(x) if u(x) > 2 => { v(1); } Some(_) => { w(1); } None => {} }
}
fn go27(n: u32) {
    match u(n) { 0 => { v(1); } 1 | 2 => { w(1); return; } _ => {} } t(1);
}
fn go28(n: u32) {
    let mut a = [0u32; 9]; a[u(1) as usize] = v(1);
}
fn go29(n: u32) {
    let mut a = 0; a += u(1); a = v(1) + w(1);
}
fn go30(n: u32) {
    let f = |x| u(x); v(1); f(1);
}
fn go31(n: u32) {
    let u2 = u(v(1)); let v = u(w(1));
}
fn go32(n: u32) {
    let u = u(v(1));
}
fn go33(n: u32) {
    let r = (|| -> Option<u32> { let x = t(n)?; Some(u(x)) })(); v(1);
}
fn go34(n: u32) {
    let c = std::cell::OnceCell::new(); c.get_or_init(|| u(1)); v(1);
}
fn go35(n: u32) {
    let p = Some(1).and_then(|x| t(x)).map(|x| u(x)); v(1);
}
fn go36(n: u32) {
    let mut m = std::collections::HashMap::new(); m.entry(u(1)).or_insert_with(|| v(1)); w(1);
}
fn go37(n: u32) {
    let mut l = vec![2u32, 1]; l.sort_by_key(|x| u(*x)); v(1);
}
fn go38(n: u32) {
    let mut l = vec![2u32, 1]; l.retain(|x| u(*x) > 0); v(1);
}
fn go39(n: u32) {
    let mut l = vec![1u32]; l.extend((0..n).map(|x| u(x))); v(1);
}
fn go40(n: u32) {
    let p: Option<Vec<u32>> = (0..n).map(|x| { u(x); None }).collect(); v(1);
}
fn go41(n: u32) {
    let p = (0..n).map(|x| u(x)).max().map(|x| v(x)); w(1);
}
fn go42(n: u32) {
    let p = (0..n).find_map(|x| t(x)).map(|x| u(x)); w(1);
}
fn go43(n: u32) {
    let p = [1u32, 2].iter().flat_map(|x| vec![u(*x)]).count(); v(1);
}
fn go44(n: u32) {
    let p = std::iter::once(1).chain((0..n).map(|x| u(x))); v(1); p.count();
}
fn go45(n: u32) {
    let p = t(n).into_iter().map(|x| u(x)); v(1); let q: u32 = p.sum();
}
fn go46(n: u32) {
    let p = t(n).iter().map(|x| u(*x)).next(); v(1);
}
fn go47(n: u32) {
    let b: Box<dyn Fn() -> u32> = Box::new(|| u(1)); v(1); b();
}
fn go48(n: u32) {
    let p = matches!(t(n), Some(_)) && u(1) > 0; v(1);
}
fn go49(n: u32) {
    let p = 'a: { if n > 1 { break 'a u(1); } v(1) }; w(1);
}
fn go50(n: u32) {
    loop { u(1); if n > 1 { v(1); break; } w(1); return; } t(1);
}
fn go51(n: u32) {
    let p = t(n).inspect(|x| { u(*x); }); v(1);
}
fn go52(n: u32) {
    let p = t(n).get_or_insert_with(|| u(1)).clone(); v(1);
}
fn go53(n: u32) {
    let s = S { a: u(1), b: v(1) }; w(1);
}
fn go54(n: u32) {
    let S { a, .. } = S { b: u(1), a: v(1) }; w(a);
}
fn go55(n: u32) {
    let p = (0..n).map(u).map(v); w(1); let q: u32 = p.sum();
}
fn go56(n: u32) {
    let p = t(n).map(u); w(1);
}
fn go57(n: u32) {
    let p = t(n).unwrap_or_else(|| { v(1); 3 }); u(p);
}
fn go58(n: u32) {
    let p = (n > 1).then(|| u(1)).unwrap_or_else(|| v(1)); w(1);
}
fn go59(n: u32) {
    let p = t(n).filter(|x| { u(*x); true }).is_none(); v(1);
}
fn go60(n: u32) {
    let r: Result<u32, u32> = t(n).ok_or(u(1)).map_err(|e| v(e)); w(1);
}
fn go61(n: u32) {
    let p = (1..n + 2).step_by(2).map(|x| u(x)).collect::<Vec<_>>().len(); v(1);
}
fn go62(n: u32) {
    let p = t(n).as_ref().map(|x| u(*x)).or_else(|| t2(1)); v(1);
}
fn go63(n: u32) {
    for x in 0..u(n) { v(1); if x > 0 { return; } } w(1);
}
fn go64(n: u32) {
    for x in 0..n { if u(x) > 1 { continue; } v(1); } w(1);
}
fn go65(n: u32) {
    if n > 1 { if n > 2 { return; } u(1); } v(1);
}
`,
    ran: [["t,v"],["t,w"],["t,u,v"],["t,u,v"],["t,u,w"],["t,u,w"],["t,u,v"],["t,v"],["t,t2,v"],["v","u,v","u,u,v","u,u,u,v"],["v","v,u","v,u,u","v,u,u,u"],["v","v,u"],["w","u,v,w","u,v,u,v,w","u,v,u,v,u,v,w"],["v,w","v,u,w"],["v","u,v","u,u,v"],["v","u,v","u,u,v","u,u,u,v"],["u,v,w"],["v,u,w"],["u,w"],["u,w"],["u,w","u,v"],["u,w","u,v,w"],["u,v,w","u,w"],["t,u","t,v"],["t,v,w","t,u,w"],["t,v","t,u,v"],["t","t,u,w","t,u,v"],["u,v,t","u,w","u,t"],["v,u"],["u,v,w"],["v,u"],["v,u,w,u"],["v,u"],["t,v","t,u,v"],["u,v"],["t,v"],["u,v,w"],["u,u,v"],["u,u,v"],["v","u,v","u,u,v","u,u,u,v"],["v","u,v"],["w","u,v,w","u,u,v,w","u,u,u,v,w"],["w","t,w","t,t,w","t,t,t,u,w"],["u,u,v"],["v","v,u","v,u,u","v,u,u,u"],["t,v","t,v,u"],["t,v","t,u,v"],["v,u"],["t,v","t,u,v"],["v,w","u,w"],["u,w","u,v,t"],["t,v","t,u,v"],["t,u,v","t,v"],["u,v,w"],["u,v,w"],["w","w,u,v","w,u,v,u,v","w,u,v,u,v,u,v"],["t,w","t,u,w"],["t,v,u","t,u"],["v,w","u,w"],["t,v","t,u,v"],["t,u,v,w","t,u,w"],["u,v","u,u,v"],["t,t2,v","t,u,v"],["u,w","u,v,w","u,v,v"],["w","u,v,w","u,v,u,v,w","u,v,u,v,u,w"],["v","u,v",""]]},
  tk: {file: "tk/main.rs", code: `#![allow(warnings)]
use std::sync::Mutex;
use anyhow::{bail, ensure, Context};
use futures::{FutureExt, StreamExt, future::Future};
use itertools::Itertools;
static LOG: Mutex<Vec<String>> = Mutex::new(vec![]);
fn put(s: &str) { LOG.lock().unwrap().push(s.into()); }
struct D(Box<dyn FnMut()>);
impl Drop for D { fn drop(&mut self) { (self.0)(); } }
fn u(n: u32) -> u32 { put("u"); n }
fn v(n: u32) -> u32 { put("v"); n }
fn w(n: u32) -> u32 { put("w"); n }
fn t(n: u32) -> u32 { put("t"); n }
fn u2(n: u32) -> u32 { put("u2"); n }
async fn au(n: u32) -> u32 { put("au"); n }
async fn av(n: u32) -> u32 { put("av"); n }
async fn aw(n: u32) -> u32 { put("aw"); n }
fn t0(n: u32) -> Option<u32> { put("t0"); if n > 1 { Some(n) } else { None } }
async fn am(n: u32) -> Option<u32> { put("am"); if n > 1 { Some(n) } else { None } }
async fn at(n: u32) -> anyhow::Result<u32> { put("at"); if n > 1 { bail!("no") } Ok(n) }
async fn at2(n: u32) -> anyhow::Result<u32> { put("at2"); Ok(n) }
async fn go0(n: u32) -> anyhow::Result<()> {
    let p = au(1); v(1); p.await;
    Ok(())
}
async fn go1(n: u32) -> anyhow::Result<()> {
    let p = au(v(1)).await; w(1);
    Ok(())
}
async fn go2(n: u32) -> anyhow::Result<()> {
    tokio::join!(au(1), av(1)); w(1);
    Ok(())
}
async fn go3(n: u32) -> anyhow::Result<()> {
    let (a, b) = tokio::join!(async { u(1); v(1) }, aw(1)); t(a);
    Ok(())
}
async fn go4(n: u32) -> anyhow::Result<()> {
    let r = tokio::try_join!(at(n), at2(n)); v(1);
    Ok(())
}
async fn go5(n: u32) -> anyhow::Result<()> {
    let h = tokio::spawn(au(1)); v(1); h.await; w(1);
    Ok(())
}
async fn go6(n: u32) -> anyhow::Result<()> {
    let h = tokio::spawn(async move { u(1); av(1).await; }); h.await; w(1);
    Ok(())
}
async fn go7(n: u32) -> anyhow::Result<()> {
    let h = tokio::task::spawn_blocking(move || u(1)); h.await; v(1);
    Ok(())
}
async fn go8(n: u32) -> anyhow::Result<()> {
    tokio::select! { x = au(1) => { v(x); } x = aw(1) => { t(x); } }
    Ok(())
}
async fn go9(n: u32) -> anyhow::Result<()> {
    tokio::select! { biased; Some(x) = am(n) => { v(x); } x = aw(1) => { t(x); } } u(1);
    Ok(())
}
async fn go10(n: u32) -> anyhow::Result<()> {
    tokio::select! { x = au(1), if n > 1 => { v(x); } else => { w(1); } } t(1);
    Ok(())
}
async fn go11(n: u32) -> anyhow::Result<()> {
    let x = am(n).await.map(|x| v(x)); w(1);
    Ok(())
}
async fn go12(n: u32) -> anyhow::Result<()> {
    let Some(x) = am(n).await else { v(1); return Ok(()); }; w(1);
    Ok(())
}
async fn go13(n: u32) -> anyhow::Result<()> {
    let x = at(n).await?; v(1);
    Ok(())
}
async fn go14(n: u32) -> anyhow::Result<()> {
    let x = at(n).await.map_err(|e| { v(1); e })?; w(1);
    Ok(())
}
async fn go15(n: u32) -> anyhow::Result<()> {
    let x = at(n).await.context(u(1))?; w(1);
    Ok(())
}
async fn go16(n: u32) -> anyhow::Result<()> {
    let x = at(n).await.with_context(|| u(1))?; w(1);
    Ok(())
}
async fn go17(n: u32) -> anyhow::Result<()> {
    ensure!(u(n) > 1, "no {}", v(1)); w(1);
    Ok(())
}
async fn go18(n: u32) -> anyhow::Result<()> {
    if n > 1 { bail!("no {}", v(1)); } w(1);
    Ok(())
}
async fn go19(n: u32) -> anyhow::Result<()> {
    let x = if n > 1 { bail!("no") } else { u(1) }; w(1);
    Ok(())
}
async fn go20(n: u32) -> anyhow::Result<()> {
    match at(n).await { Ok(x) => { v(x); } Err(e) if u(n) > 0 => { w(1); return Err(e); } Err(_) => {} } t(1);
    Ok(())
}
async fn go21(n: u32) -> anyhow::Result<()> {
    let l = futures::future::join_all((0..n).map(|x| au(x))).await; v(1);
    Ok(())
}
async fn go22(n: u32) -> anyhow::Result<()> {
    let l = futures::future::join_all((0..n).map(|x| async move { u(x); av(x).await })).await; w(1);
    Ok(())
}
async fn go23(n: u32) -> anyhow::Result<()> {
    let s = futures::stream::iter(0..n).then(|x| au(x)); v(1); let l: Vec<u32> = s.collect().await;
    Ok(())
}
async fn go24(n: u32) -> anyhow::Result<()> {
    let s = futures::stream::iter(0..n).map(|x| u(x)); v(1); let l: Vec<u32> = s.collect().await;
    Ok(())
}
async fn go25(n: u32) -> anyhow::Result<()> {
    let l: Vec<u32> = futures::stream::iter(0..n).map(|x| au(x)).buffer_unordered(2).collect().await; v(1);
    Ok(())
}
async fn go26(n: u32) -> anyhow::Result<()> {
    futures::stream::iter(0..n).for_each(|x| async move { u(x); }).await; v(1);
    Ok(())
}
async fn go27(n: u32) -> anyhow::Result<()> {
    let f = au(1).map(|x| v(x)); w(1); f.await;
    Ok(())
}
async fn go28(n: u32) -> anyhow::Result<()> {
    let f = au(1).then(|x| av(x)); w(1); f.await;
    Ok(())
}
async fn go29(n: u32) -> anyhow::Result<()> {
    let f = au(1).map(|x| v(x)).await; w(1);
    Ok(())
}
async fn go30(n: u32) -> anyhow::Result<()> {
    let (tx, mut rx) = tokio::sync::mpsc::channel(4); tx.send(u(1)).await; while let Some(x) = rx.recv().await { v(x); break; } w(1);
    Ok(())
}
async fn go31(n: u32) -> anyhow::Result<()> {
    let x = tokio::time::timeout(std::time::Duration::from_millis(9), au(1)).await; v(1);
    Ok(())
}
async fn go32(n: u32) -> anyhow::Result<()> {
    let f = async { u(1) }; v(1); f.await;
    Ok(())
}
async fn go33(n: u32) -> anyhow::Result<()> {
    let f = async { u(1) }; v(1); drop(f);
    Ok(())
}
async fn go34(n: u32) -> anyhow::Result<()> {
    let f = async || u(1); v(1); f().await;
    Ok(())
}
async fn go35(n: u32) -> anyhow::Result<()> {
    let c = tokio::sync::OnceCell::new(); c.get_or_init(|| au(1)).await; v(1);
    Ok(())
}
async fn go36(n: u32) -> anyhow::Result<()> {
    let o = Some(1).filter(|_| n > 1).map(|x| u(x)); v(1);
    Ok(())
}
async fn go37(n: u32) -> anyhow::Result<()> {
    let r: anyhow::Result<Vec<u32>> = (0..n).map(|x| { u(x); if x > 0 { bail!("no") } Ok(x) }).collect(); v(1);
    Ok(())
}
async fn go38(n: u32) -> anyhow::Result<()> {
    let r: anyhow::Result<u32> = (|| { u(1); if n > 1 { bail!("no") } Ok(v(1)) })(); w(1);
    Ok(())
}
async fn go39(n: u32) -> anyhow::Result<()> {
    let r: anyhow::Result<u32> = async { at(n).await?; Ok(v(1)) }.await; w(1);
    Ok(())
}
async fn go40(n: u32) -> anyhow::Result<()> {
    let u = u(v(1)); w(u);
    Ok(())
}
async fn go41(n: u32) -> anyhow::Result<()> {
    let v = u(v(1)) + w(1);
    Ok(())
}
async fn go42(n: u32) -> anyhow::Result<()> {
    let s = format!("{}{}", u(v(1)), w(1)); t(1);
    Ok(())
}
async fn go43(n: u32) -> anyhow::Result<()> {
    let l = vec![u(1); v(2) as usize]; w(1);
    Ok(())
}
async fn go44(n: u32) -> anyhow::Result<()> {
    let l = vec![au(1), au(2)]; v(1); for f in l { f.await; }
    Ok(())
}
async fn go45(n: u32) -> anyhow::Result<()> {
    let mut l = vec![1, 2, 3]; let d: Vec<u32> = l.drain(..).filter(|x| u(*x) > 1).collect(); v(1);
    Ok(())
}
async fn go46(n: u32) -> anyhow::Result<()> {
    let p = [3u32, 1].into_iter().sorted_by_key(|x| u(*x)); v(1); p.count();
    Ok(())
}
async fn go47(n: u32) -> anyhow::Result<()> {
    let p = (0..n).chunks(2); let q = u(1); v(1);
    Ok(())
}
async fn go48(n: u32) -> anyhow::Result<()> {
    for (i, x) in (0..n).map(|x| u(x)).enumerate() { if i > 0 { break; } v(x); } w(1);
    Ok(())
}
async fn go49(n: u32) -> anyhow::Result<()> {
    let p = (0..n).take_while(|x| u(*x) < 1).count(); v(1);
    Ok(())
}
async fn go50(n: u32) -> anyhow::Result<()> {
    let p = (0..n).try_for_each(|x| { u(x); if x > 0 { None } else { Some(()) } }); v(1);
    Ok(())
}
async fn go51(n: u32) -> anyhow::Result<()> {
    let p = t0(n).map(|x| u(x)).unwrap_or_default() + v(1); w(1);
    Ok(())
}
async fn go52(n: u32) -> anyhow::Result<()> {
    let p = t0(n).map_or(0, |x| u(x)).max(v(1)); w(1);
    Ok(())
}
async fn go53(n: u32) -> anyhow::Result<()> {
    let p = t0(n).is_none() || u(1) > 0; v(1);
    Ok(())
}
async fn go54(n: u32) -> anyhow::Result<()> {
    let p = t0(n).or(t0(u(2))).map(|x| v(x)); w(1);
    Ok(())
}
async fn go55(n: u32) -> anyhow::Result<()> {
    let p = t0(n).xor(Some(u(1))); v(1);
    Ok(())
}
async fn go56(n: u32) -> anyhow::Result<()> {
    let p = t0(n).take().map(|x| u(x)); v(1);
    Ok(())
}
async fn go57(n: u32) -> anyhow::Result<()> {
    let p = t0(n).ok_or(1).and_then(|x| if u(x) > 2 { Err(v(1)) } else { Ok(1) }); w(1);
    Ok(())
}
async fn go58(n: u32) -> anyhow::Result<()> {
    let x; if n > 1 { x = u(1); } else { x = v(1); } w(x);
    Ok(())
}
async fn go59(n: u32) -> anyhow::Result<()> {
    unsafe { u(1); } { v(1); if n > 1 { return Ok(()); } } w(1);
    Ok(())
}
async fn go60(n: u32) -> anyhow::Result<()> {
    let g = std::sync::Mutex::new(1); *g.lock().unwrap() = u(1); v(1);
    Ok(())
}
async fn go61(n: u32) -> anyhow::Result<()> {
    std::thread::scope(|s| { s.spawn(|| 1); u2(1); }); v(1);
    Ok(())
}
async fn go62(n: u32) -> anyhow::Result<()> {
    let p = std::iter::from_fn(|| { u(1); None::<u32> }); v(1); p.count();
    Ok(())
}
async fn go63(n: u32) -> anyhow::Result<()> {
    let p = std::iter::repeat_with(|| u(1)).take(2); v(1); p.count();
    Ok(())
}
async fn go64(n: u32) -> anyhow::Result<()> {
    let p = std::iter::successors(Some(1), |x| { u(*x); None }); v(1); p.count();
    Ok(())
}
async fn go65(n: u32) -> anyhow::Result<()> {
    let d = D(Box::new(|| { u(1); })); v(1); drop(d); w(1);
    Ok(())
}
async fn go66(n: u32) -> anyhow::Result<()> {
    let b = u(n) > 1; if !b { return Ok(()); } else if v(1) > 5 { w(1); } t(1);
    Ok(())
}
async fn go67(n: u32) -> anyhow::Result<()> {
    let r = std::panic::catch_unwind(|| { v(1); }); w(1);
    Ok(())
}
`,
    ran: [["v,au"],["v,au,w"],["au,av,w"],["u,v,aw,t"],["at,at2,v","at,v"],["v,au,w"],["u,av,w"],["u,v"],["au,v","aw,t"],["am,aw,t,u","am,v,u"],["w,t","au,v,t"],["am,w","am,v,w"],["am,v","am,w"],["at,v","at"],["at,w","at,v"],["at,u,w","at,u"],["at,w","at,u"],["u,v","u,w"],["w","v"],["u,w",""],["at,v,t","at,u,w"],["v","au,v","au,au,v","au,au,au,v"],["w","u,av,w","u,av,u,av,w","u,av,u,av,u,av,w"],["v","v,au","v,au,au","v,au,au,au"],["v","v,u","v,u,u","v,u,u,u"],["v","au,v","au,au,v","au,au,au,v"],["v","u,v","u,u,v","u,u,u,v"],["w,au,v"],["w,au,av"],["au,v,w"],["u,v,w"],["au,v"],["v,u"],["v"],["v,u"],["au,v"],["v","u,v"],["v","u,v","u,u,v"],["u,v,w","u,w"],["at,v,w","at,w"],["v,u,w"],["v,u,w"],["v,u,w,t"],["u,v,w"],["v,au,au"],["u,u,u,v"],["u,u,v"],["u,v"],["w","u,v,w","u,v,u,w"],["v","u,v","u,u,v"],["v","u,v","u,u,v"],["t0,v,w","t0,u,v,w"],["t0,v,w","t0,u,v,w"],["t0,v","t0,u,v"],["t0,u,t0,v,w"],["t0,u,v"],["t0,v","t0,u,v"],["t0,w","t0,u,w","t0,u,v,w"],["v,w","u,w"],["u,v,w","u,v"],["u,v"],["u2,v"],["v,u"],["v,u,u"],["v,u"],["v,u,w"],["u","u,v,t"],["v,w"]]},
  py: {file: "py/main.py", code: `import functools, itertools
LOG = []
def u(n):
    LOG.append("u"); return n
def v(n):
    LOG.append("v"); return n
def w(n):
    LOG.append("w"); return n
def t(n):
    LOG.append("t"); return n
def gen(n):
    v(1)
    for i in range(n):
        yield i
def go0(n):
    p = map(u, range(n)); v(1); list(p)
def go1(n):
    p = map(lambda x: u(x), range(n)); v(1); list(p)
def go2(n):
    p = list(map(lambda x: u(x), range(n))); v(1)
def go3(n):
    p = [u(x) for x in range(v(n))]; w(1)
def go4(n):
    p = (u(x) for x in range(v(n))); w(1); sum(p)
def go5(n):
    p = {u(x): v(x) for x in range(n)}; w(1)
def go6(n):
    p = any(u(x) > 0 for x in range(n)); v(1)
def go7(n):
    p = sorted([2, 1], key=lambda x: u(x)); v(1)
def go8(n):
    p = u(1) if v(n) > 1 else w(1)
def go9(n):
    p = u(n) > 1 and v(1); w(1)
def go10(n):
    p = u(n) > 1 or v(1); w(1)
def go11(n):
    a = [0] * 99; a[u(1)] = v(1); w(1)
def go12(n):
    a = 0; a += u(1); a = v(a)
def go13(n):
    u2 = u(v(1)); w(1)
def go14(n):
    f = lambda: u(1); v(1); f()
def go15(n):
    p = dict(a=u(1), b=v(1)); w(1)
def go16(n):
    print(u(v(1)), w(1))
def go17(n):
    p = f"{u(1)} {v(1)}"; w(1)
def go18(n):
    p = u(1) < v(n) < w(1)
def go19(n):
    assert u(1) < 99, v(1); w(1)
def go20(n):
    p = next((u(x) for x in range(n)), None); v(1)
def go21(n):
    p = filter(lambda x: u(x) > 1, range(n)); v(1); list(p)
def go22(n):
    p = functools.reduce(lambda a, b: u(b), range(n), 0); v(1)
def go23(n):
    p = [v(y) for y in [u(x) for x in range(n)] if w(y)]
def go24(n):
    p = gen(n); u(1); list(p)
def go25(n):
    p = list(gen(n)); u(1)
def go26(n):
    [u(x) for x in gen(n)]; w(1)
def go27(n):
    p = min(range(n + 1), key=u); v(1)
def go28(n):
    p = max((v(x) for x in range(n + 1)), default=0); w(1)
def go29(n):
    p = (y := u(1)) + v(y); w(1)
def go30(n):
    p = zip(map(lambda x: u(x), range(n)), [1]); v(1); list(p)
def go31(n):
    p = n > 1 and [u(x) for x in range(n)]; v(1)
def go32(n):
    p = ''.join(str(u(x)) for x in range(n)); v(1)
def go33(n):
    p = itertools.chain((u(x) for x in range(n)), [v(1)]); w(1); list(p)
def go34(n):
    p = iter(lambda: u(9), 9); v(1)
`,
    ran: [["v","v,u","v,u,u","v,u,u,u"],["v","v,u","v,u,u","v,u,u,u",""],["v","u,v","u,u,v","u,u,u,v"],["v,w","v,u,w","v,u,u,w","v,u,u,u,w"],["v,w","v,w,u","v,w,u,u","v,w,u,u,u"],["w","u,v,w","u,v,u,v,w","u,v,u,v,u,v,w"],["v","u,v","u,u,v"],["u,u,v"],["v,w","v,u"],["u,w","u,v,w"],["u,v,w","u,w"],["v,u,w"],["u,v"],["v,u,w"],["v,u"],["u,v,w"],["v,u,w"],["u,v,w"],["u,v","u,v,w"],["u,w"],["v","u,v"],["v","v,u","v,u,u","v,u,u,u"],["v","u,v","u,u,v","u,u,u,v"],["","u,w","u,u,w,w,v","u,u,u,w,w,v,w,v"],["u,v"],["v,u"],["v,w","v,u,w","v,u,u,w","v,u,u,u,w"],["u,v","u,u,v","u,u,u,v","u,u,u,u,v"],["v,w","v,v,w","v,v,v,w","v,v,v,v,w"],["u,v,w"],["v","v,u","v,u,u"],["v","u,u,v","u,u,u,v"],["v","u,v","u,u,v","u,u,u,v"],["v,w","v,w,u","v,w,u,u","v,w,u,u,u"],["v"]]},
  js: {file: "js/main.js", code: `const LOG = [];
function u(n) { LOG.push("u"); return n; }
function v(n) { LOG.push("v"); return n; }
function w(n) { LOG.push("w"); return n; }
function t(n) { LOG.push("t"); return n; }
function maybe(n) { return n > 1 ? Object.assign(n, {}) : undefined; }
function* gen(n) { v(1); for (let i = 0; i < n; i++) yield i; }
async function go0(n) {
  const p = [1, 2].slice(0, n).map(x => u(x)); v(1);
}
async function go1(n) {
  const p = u(n) > 1 ? v(1) : w(1);
}
async function go2(n) {
  const p = u(n) > 1 && v(1); w(1);
}
async function go3(n) {
  const p = maybe(n) ?? u(1); v(1);
}
async function go4(n) {
  const p = maybe(n)?.toFixed(u(1)); v(1);
}
async function go5(n) {
  const p = maybe(n)?.a.b(u(1)).c(v(1)); w(1);
}
async function go6(n) {
  let p = maybe(n); p ??= u(1); v(1);
}
async function go7(n) {
  let p = maybe(n); p ||= u(1); v(1);
}
async function go8(n) {
  let p = maybe(n); p &&= u(1); v(1);
}
async function go9(n) {
  const a = []; a[u(1)] = v(1); w(1);
}
async function go10(n) {
  const {x = u(1)} = {x: n > 1 ? 1 : undefined}; v(1);
}
async function go11(n) {
  const [x = u(1)] = n > 1 ? [1] : []; v(1);
}
async function go12(n) {
  const p = \`\${u(1)} \${v(1)}\`; w(1);
}
async function go13(n) {
  do { u(1); if (n > 1) break; } while (v(0)); w(1);
}
async function go14(n) {
  for (let i = u(0); i < v(n); i += w(1)) { t(i); }
}
async function go15(n) {
  for (let i = 0; i < n; i++) { u(i); if (i) return; } v(1);
}
async function go16(n) {
  switch (n) { case u(1): v(1); case 2: w(1); break; default: t(1); }
}
async function go17(n) {
  const p = [3, 1].sort((a, b) => u(a) - b); v(1);
}
async function go18(n) {
  const p = Array.from({length: n}, () => u(1)); v(1);
}
async function go19(n) {
  const p = [1].values().map(x => u(x)); v(1); [...p];
}
async function go20(n) {
  const p = new Map([[1, u(1)]]); v(1);
}
async function go21(n) {
  const f = () => u(1); v(1); f();
}
async function go22(n) {
  const p = (u(1), v(1)); w(1);
}
async function go23(n) {
  const p = {a: u(1), [v(1)]: w(1)}; t(1);
}
async function go24(n) {
  await Promise.resolve(1).then(x => u(x)); v(1);
}
async function go25(n) {
  Promise.resolve(1).then(x => u(x)); v(1);
}
async function go26(n) {
  await Promise.all([1, 2].map(async x => { await 0; u(x); })); v(1);
}
async function go27(n) {
  [1, 2].forEach(async x => { await 0; u(x); }); v(1);
}
async function go28(n) {
  try { u(1); if (n > 1) throw 1; v(1); } catch { w(1); } finally { t(1); }
}
async function go29(n) {
  a: for (const x of [1, 2]) { for (const y of [1]) { if (n > 1) break a; u(1); } v(1); } w(1);
}
async function go30(n) {
  const p = u(v(1)) + w(1);
}
async function go31(n) {
  const p = [1, 2].reduce((a, x) => a + u(x), v(0)); w(1);
}
async function go32(n) {
  const p = 'aa'.replace(/a/g, () => u(1)); v(1);
}
async function go33(n) {
  queueMicrotask(() => u(1)); v(1);
}
async function go34(n) {
  const p = JSON.stringify({a: 1}, (k, x) => u(1) && x); v(1);
}
async function go35(n) {
  if (!n) return; u(1); if (n > 1) { v(1); return; } w(1);
}
async function go36(n) {
  const p = new Promise(r => { u(1); r(1); }); v(1);
}
async function go37(n) {
  const p = gen(n); u(1); [...p];
}
async function go38(n) {
  for (const x of gen(n)) { u(x); } w(1);
}
async function go39(n) {
  const u2 = u(1), v2 = v(u2); w(1);
}
async function go40(n) {
  const o = {get u3() { return u(1); }}; v(1); o.u3;
}
async function go41(n) {
  const p = [1, 2].find(x => u(x) > 1); v(1);
}
async function go42(n) {
  label: { if (n) break label; u(1); } v(1);
}
async function go43(n) {
  with_: if (u(n)) { v(1); } else if (w(n)) { t(1); }
}`,
    ran: [["v","u,v","u,u,v"],["u,w","u,v"],["u,w","u,v,w"],["u,v","v"],["v","u,v"],["w",""],["u,v","v"],["u,v","v"],["v","u,v"],["u,v,w"],["u,v","v"],["u,v","v"],["u,v,w"],["u,v,w","u,w"],["u,v","u,v,t,w,v","u,v,t,w,v,t,w,v","u,v,t,w,v,t,w,v,t,w,v"],["v","u,v","u,u"],["u,t","u,v,w","u,w"],["u,v"],["v","u,v","u,u,v","u,u,u,v"],["v,u"],["u,v"],["v,u"],["u,v,w"],["u,v,w,t"],["u,v"],["v,u"],["u,u,v"],["v,u,u"],["u,v,t","u,w,t"],["u,v,u,v,w","w"],["v,u,w"],["v,u,u,w"],["u,u,v"],["v,u"],["u,u,v"],["","u,w","u,v"],["u,v"],["u,v"],["v,w","v,u,w","v,u,u,w","v,u,u,u,w"],["u,v,w"],["v,u"],["u,u,v"],["u,v","v"],["u,w","u,v"]]},
  java: {file: "java/main.java", code: `import java.util.*;
import java.util.concurrent.*;
import java.util.stream.*;
class Main {
 static List<String> LOG = Collections.synchronizedList(new ArrayList<>());
 static int u(int n) { LOG.add("u"); return n; }
 static int v(int n) { LOG.add("v"); return n; }
 static int w(int n) { LOG.add("w"); return n; }
 static int t(int n) { LOG.add("t"); return n; }
 static Optional<Integer> maybe(int n) { return n > 1 ? Optional.of(n) : Optional.empty(); }
 static void go0(int n) {
  var p = IntStream.range(0, n).mapToObj(x -> u(x)); v(1); p.toList();
 }
 static void go1(int n) {
  var p = IntStream.range(0, n).mapToObj(x -> u(x)).toList(); v(1);
 }
 static void go2(int n) {
  var p = maybe(n).map(x -> u(x)); v(1);
 }
 static void go3(int n) {
  var p = maybe(n).map(x -> u(x)).orElseGet(() -> v(1)); w(1);
 }
 static void go4(int n) {
  var p = maybe(n).orElse(u(1)); v(1);
 }
 static void go5(int n) {
  maybe(n).ifPresent(x -> u(x)); v(1);
 }
 static void go6(int n) {
  maybe(n).ifPresentOrElse(x -> u(x), () -> v(1)); w(1);
 }
 static void go7(int n) {
  var p = maybe(n).filter(x -> u(x) > 1).isPresent(); v(1);
 }
 static void go8(int n) {
  int[] a = new int[99]; a[u(1)] = v(1);
 }
 static void go9(int n) {
  int a = 0; a += u(1); a = v(1) + w(a);
 }
 static void go10(int n) {
  var m = new HashMap<Integer, Integer>(); m.computeIfAbsent(u(1), k -> v(k)); w(1);
 }
 static void go11(int n) {
  var l = new ArrayList<>(List.of(1, 2)); l.removeIf(x -> u(x) > 1); v(1);
 }
 static void go12(int n) {
  var l = new ArrayList<>(List.of(1, 2)); l.sort(Comparator.comparing(x -> u(x))); v(1);
 }
 static void go13(int n) {
  var p = List.of(1, 2).stream().reduce(u(0), (a, x) -> a + v(x)); w(1);
 }
 static void go14(int n) {
  int p = switch (n) { case 0 -> u(1); case 1 -> v(1); default -> { w(1); yield 1; } };
 }
 static void go15(int n) {
  switch (n) { case 0: u(1); case 1: v(1); break; default: w(1); return; } t(1);
 }
 static void go16(int n) {
  do { u(1); if (n > 1) break; } while (v(1) > 1); w(1);
 }
 static void go17(int n) {
  for (int i = u(0); i < v(n); i += w(1)) { if (n > 2) break; t(1); }
 }
 static void go18(int n) {
  Runnable f = () -> u(1); v(1); f.run();
 }
 static void go19(int n) {
  int u = u(v(1)); w(1);
 }
 static void go20(int n) {
  int p = n > 1 ? u(1) : v(1); w(1);
 }
 static void go21(int n) {
  if (u(n) > 1 && v(1) > 0 || w(1) > 1) { t(1); }
 }
 static void go22(int n) {
  try { u(1); if (n > 1) throw new RuntimeException(); v(1); } catch (RuntimeException e) { w(1); return; } finally { t(1); }
 }
 static void go23(int n) {
  assert u(n) > 9 : v(1); w(1);
 }
 static void go24(int n) {
  var p = Stream.of(u(1), v(1)).map(x -> w(x)); t(1); p.count();
 }
 static void go25(int n) {
  var p = Stream.of(1, 2).peek(x -> u(x)).toList(); v(1);
 }
 static void go26(int n) {
  var f = CompletableFuture.supplyAsync(() -> u(1)); f.join(); v(1);
 }
 static void go27(int n) {
  var p = Stream.of(1, 2).anyMatch(x -> u(x) > 1); v(1);
 }
 static void go28(int n) {
  var p = Stream.of(3, 2).sorted((a, b) -> u(a) - b); v(1); p.toList();
 }
 static void go29(int n) {
  String s = "a" + u(1) + v(1); w(1);
 }
 static void go30(int n) {
  var p = Stream.of(1).flatMap(x -> Stream.of(u(x))).findFirst().map(x -> v(x)); w(1);
 }
 static void go31(int n) {
  synchronized (Integer.valueOf(u(1))) { v(1); } w(1);
 }
}
`,
    ran: [["v","v,u","v,u,u","v,u,u,u"],["v","u,v","u,u,v","u,u,u,v"],["v","u,v"],["v,w","u,w"],["u,v"],["v","u,v"],["v,w","u,w"],["v","u,v"],["u,v"],["u,v,w"],["u,v,w"],["u,u,v"],["u,u,v"],["u,v,v,w"],["u","v","w"],["u,v,t","v,t","w"],["u,v,w","u,w"],["u,v","u,v,t,w,v","u,v,t,w,v,t,w,v"],["v,u"],["v,u,w"],["v,w","u,w"],["u,w","u,v,t"],["u,v,t","u,w,t"],["u,v"],["u,v,t"],["u,u,v"],["u,v"],["u,u,v"],["v,u"],["u,v,w"],["u,v,w"],["u,v,w"]]},
  go: {file: "go/main.go", code: `package main

import (
	"errors"
	"fmt"
	"sort"
	"strings"
	"sync"
)

var LOG []string

var _ = sort.Ints
var _ sync.Mutex

func u(n int) int {
	LOG = append(LOG, "u")
	return n
}

func v(n int) int {
	LOG = append(LOG, "v")
	return n
}

func w(n int) int {
	LOG = append(LOG, "w")
	return n
}

func t(n int) int {
	LOG = append(LOG, "t")
	return n
}

func bad(n int) error {
	if n > 1 {
		return errors.New("x")
	}
	return nil
}

func go0(n int) {
	a := make([]int, 99); a[1] = u(1); v(1)
}

func go1(n int) {
	p := u(v(1)); _ = p; w(1)
}

func go2(n int) {
	defer u(1); v(1); if n > 1 { return }; w(1)
}

func go3(n int) {
	defer func() { u(1) }(); v(1)
}

func go4(n int) {
	defer u(v(1)); w(1)
}

func go5(n int) {
	func() { u(1) }(); v(1)
}

func go6(n int) {
	f := func() int { return u(1) }; v(1); f()
}

func go7(n int) {
	if x := u(n); x > 1 { v(1) } else if w(1) > 0 { t(1) }
}

func go8(n int) {
	switch { case u(n) > 2: v(1); case w(n) > 1: t(1) }
}

func go9(n int) {
	switch n { case 0: u(1); fallthrough; case 1: v(1); default: w(1); return }; t(1)
}

func go10(n int) {
	for i := u(0); i < v(n); i += w(1) { if n > 2 { break }; t(1) }
}

func go11(n int) {
	for i := range make([]int, u(n)) { if i > 1 { return }; v(1) }; w(1)
}

func go12(n int) {
	_ = u(n) > 1 && v(1) > 0; w(1)
}

func go13(n int) {
	if err := bad(n); err != nil { u(1); return }; v(1)
}

func go14(n int) {
	if n > 1 { panic(u(1)) }; v(1)
}

func go15(n int) {
	var o sync.Once; o.Do(func() { u(1) }); v(1)
}

func go16(n int) {
	var g sync.WaitGroup; g.Add(1); go func() { defer g.Done(); u(1) }(); g.Wait(); v(1)
}

func go17(n int) {
	l := []int{3, 1}; sort.Slice(l, func(a, b int) bool { return u(1) > 0 }); v(1)
}

func go18(n int) {
	c := make(chan int, 1); c <- u(1); select { case x := <-c: v(x); default: w(1) }
}

func go19(n int) {
	m := map[int]int{u(1): v(1)}; _ = m; w(1)
}

func go20(n int) {
	outer: for i := 0; i < 2; i++ { for { if n > 1 { break outer }; u(1); break }; v(1) }; w(1)
}

func go21(n int) {
	u := u(v(1)); _ = u; w(1)
}
`,
    ran: [["u,v"],["v,u,w"],["v,w,u","v,u"],["v,u"],["v,w,u"],["u,v"],["v,u"],["u,w,t","u,v"],["u,w","u,w,t","u,v"],["u,v,t","v,t","w"],["u,v","u,v,t,w,v","u,v,t,w,v,t,w,v"],["u,w","u,v,w","u,v,v,w","u,v,v"],["u,w","u,v,w"],["v","u"],["v","u"],["u,v"],["u,v"],["u,v"],["u,v"],["u,v,w"],["u,v,u,v,w","w"],["v,u,w"]]},
  rb: {file: "rb/main.rb", code: `LOG = []
def u(n)
  LOG << "u"
  n
end
def v(n)
  LOG << "v"
  n
end
def w(n)
  LOG << "w"
  n
end
def t(n)
  LOG << "t"
  n
end
def maybe(n)
  n > 1 ? n : nil
end
def go0(n)
  p1 = (0...n).map { |x| u(x) }; v(1)
end
def go1(n)
  p1 = (0...n).lazy.map { |x| u(x) }; v(1); p1.to_a
end
def go2(n)
  p1 = u(n) > 1 ? v(1) : w(1)
end
def go3(n)
  u(1) if n > 1; v(1)
end
def go4(n)
  u(1) unless v(n) > 1; w(1)
end
def go5(n)
  return if n > 1; u(1)
end
def go6(n)
  u(1) while v(1) > 1; w(1)
end
def go7(n)
  begin; u(1); end while v(1) > 1; w(1)
end
def go8(n)
  p1 = u(n) > 1 && v(1); w(1)
end
def go9(n)
  p1 = nil; p1 ||= u(1); v(1)
end
def go10(n)
  p1 = n; p1 ||= u(1); v(1)
end
def go11(n)
  p1 = maybe(n)&.+(u(1)); v(1)
end
def go12(n)
  u(n) > 1 and return; v(1)
end
def go13(n)
  p1 = proc { u(1) }; v(1); p1.call
end
def go14(n)
  p1 = lambda { |x| u(x) }; v(1); p1.call(1)
end
def go15(n)
  p1 = ->(x) { u(x) }; v(1); p1.(1)
end
def go16(n)
  n.times { |x| u(x); next if x > 0; v(1) }; w(1)
end
def go17(n)
  h = {}; h.fetch(1) { u(1) }; v(1)
end
def go18(n)
  h = Hash.new { |a, k| u(1) }; v(1); h[1]
end
def go19(n)
  begin; u(1); raise "x" if n > 1; v(1); rescue; w(1); ensure; t(1); end
end
def go20(n)
  case n when u(0) then v(1) when 1 then w(1) else t(1) end
end
def go21(n)
  [1, 2].each_with_index { |x, i| u(x) }; v(1)
end
def go22(n)
  p1 = [2, 1].sort_by { |x| u(x) }; v(1)
end
def go23(n)
  p1 = [1, 2].inject(u(0)) { |a, x| a + v(x) }; w(1)
end
def go24(n)
  p1 = "#{u(1)} #{v(1)}"; w(1)
end
def go25(n)
  a = []; a[u(1)] = v(1); w(1)
end
def go26(n)
  p1 = 1.then { |x| u(x) }; v(1)
end
def go27(n)
  p1 = [1].tap { |x| u(1) }.map { |x| v(x) }; w(1)
end
def go28(n)
  until u(n) >= n do v(1) end; w(1)
end
def go29(n)
  p1 = (0...n).each_slice(2).map { |x| u(1) }; v(1)
end
def go30(n)
  p1 = (0...n).find { |x| u(x) > 0 }; v(1)
end
def go31(n)
  loop do u(1); break if n > 1; v(1); break end; w(1)
end
def go32(n)
  at_exit_x = method(:u); v(1); at_exit_x.call(1)
end
`,
    ran: [["v","u,v","u,u,v","u,u,u,v"],["v","v,u","v,u,u","v,u,u,u"],["u,w","u,v"],["v","u,v"],["v,u,w","v,w"],["u",""],["v,w"],["u,v,w"],["u,w","u,v,w"],["u,v"],["v"],["v","u,v"],["u,v","u"],["v,u"],["v,u"],["v,u"],["w","u,v,w","u,v,u,w","u,v,u,u,w"],["u,v"],["v,u"],["u,v,t","u,w,t"],["u,v","u,w","u,t"],["u,u,v"],["u,u,v"],["u,v,v,w"],["u,v,w"],["u,v,w"],["u,v"],["u,v,w"],["u,w"],["v","u,v","u,u,v"],["v","u,v","u,u,v"],["u,v,w","u,w"],["v,u"]]},
  php: {file: "php/main.php", code: `<?php
$LOG = []; $L = [2, 1];
function u($n) { $GLOBALS["LOG"][] = "u"; return $n; }
function v($n) { $GLOBALS["LOG"][] = "v"; return $n; }
function w($n) { $GLOBALS["LOG"][] = "w"; return $n; }
function t($n) { $GLOBALS["LOG"][] = "t"; return $n; }
class G { function go($n) { return $n; } }
function maybe($n) { return $n > 1 ? new G() : null; }
function gen($n) { v(1); for ($i = 0; $i < $n; $i++) yield $i; }
function go0($n) {
  $p = array_map(fn($x) => u($x), $n ? range(1, $n) : []); v(1);
}
function go1($n) {
  $p = u($n) > 1 ? v(1) : w(1);
}
function go2($n) {
  $p = null; $p ??= u(1); v(1);
}
function go3($n) {
  $p = maybe($n) ?? u(1); v(1);
}
function go4($n) {
  $p = maybe($n)?->go(u(1)); v(1);
}
function go5($n) {
  $p = $n ?: u(1); v(1);
}
function go6($n) {
  $a = []; $a[u(1)] = v(1); w(1);
}
function go7($n) {
  $p = u($n) > 1 and v(1); w(1);
}
function go8($n) {
  if (!$n) return; u(1);
}
function go9($n) {
  $p = match(true) { $n > 1 => u(1), v($n) > 0 => w(1), default => t(1) };
}
function go10($n) {
  switch ($n) { case 0: u(1); case 1: v(1); break; default: w(1); return; } t(1);
}
function go11($n) {
  $f = function() { return u(1); }; v(1); $f();
}
function go12($n) {
  $p = gen($n); u(1); iterator_to_array($p);
}
function go13($n) {
  foreach (gen($n) as $x) { u($x); if ($x) break; } w(1);
}
function go14($n) {
  usort($GLOBALS['L'], fn($a, $b) => u($a) - $b); v(1);
}
function go15($n) {
  try { u(1); if ($n > 1) throw new Exception(); v(1); } catch (Exception $e) { w(1); return; } finally { t(1); }
}
function go16($n) {
  $n > 1 || u(1); v(1);
}
function go17($n) {
  do { u(1); if ($n > 1) break; } while (v(1) > 1); w(1);
}
function go18($n) {
  $p = "a" . u(1) . v(1); w(1);
}
function go19($n) {
  $p = array_reduce([1, 2], fn($a, $x) => $a + u($x), v(0)); w(1);
}
function go20($n) {
  $p = u(v(1)); w(1);
}
function go21($n) {
  for ($i = u(0); $i < v($n); $i += w(1)) { t(1); }
}
function go22($n) {
  $x = $n > 1 ? throw new Exception() : u(1); v(1);
}
function go23($n) {
  register_shutdown_function(fn() => 1); u(1); v(1);
}
function go24($n) {
  $p = array_filter([1, 2], function($x) { return u($x); }); v(1);
}`,
    ran: [["v","u,v","u,u,v","u,u,u,v"],["u,w","u,v"],["u,v"],["u,v","v"],["v","u,v"],["u,v","v"],["u,v,w"],["u,w","u,v,w"],["","u"],["v,t","v,w","u"],["u,v,t","v,t","w"],["v,u"],["u,v"],["v,w","v,u,w","v,u,u,w"],["u,v"],["u,v,t","u,w,t"],["u,v","v"],["u,v,w","u,w"],["u,v,w"],["v,u,u,w"],["v,u,w"],["u,v","u,v,t,w,v","u,v,t,w,v,t,w,v","u,v,t,w,v,t,w,v,t,w,v"],["u,v",""],["u,v"],["u,u,v"]]},
};
