fn main() {
    // LOCKIN_PUBLIC=1 makes the version for sale: `sold` leaves the test tools' commands out and switches the
    // trial and licence on (vite.config.ts does the same for the page).
    println!("cargo:rustc-check-cfg=cfg(sold)");
    println!("cargo:rerun-if-env-changed=LOCKIN_PUBLIC");
    if std::env::var("LOCKIN_PUBLIC").as_deref() == Ok("1") {
        println!("cargo:rustc-cfg=sold");
    }
    tauri_build::build()
}
