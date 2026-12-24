//! service NAME PORT: whether that Windows service is what listens on the port (used by scripts/smoke-callers.ps1).
fn main() {
    let a: Vec<String> = std::env::args().collect();
    println!("{:?}", lockin_peer::is_service(&a[1], a[2].parse().expect("a port")));
}
