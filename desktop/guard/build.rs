// Gives guard's .exe the Study Shrub icon and name, so Windows shows "Study Shrub Guard" with the right
// icon in Task Manager, Services and the admin prompt instead of a blank program.
fn main() {
    println!("cargo:rerun-if-changed=../src-tauri/icons/icon.ico");
    println!("cargo:rerun-if-env-changed=LOCKIN_VERSION");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }
    // The installer runs with admin rights from the app's folder, which any program of the person's can
    // write to, so Windows' DLLs are only ever taken from System32 and never from beside it.
    if std::env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc") {
        println!("cargo:rustc-link-arg-bins=/DEPENDENTLOADFLAG:0x800");
    }
    let mut r = winresource::WindowsResource::new();
    r.set_icon("../src-tauri/icons/icon.ico");
    r.set("FileDescription", "Study Shrub Guard");
    r.set("ProductName", "Study Shrub");
    r.set("CompanyName", "Study Shrub");
    r.set("LegalCopyright", "Study Shrub");
    if let Ok(v) = std::env::var("LOCKIN_VERSION") {
        r.set("ProductVersion", &v);
    }
    r.compile().expect("could not add the Study Shrub icon to the exe");
}
