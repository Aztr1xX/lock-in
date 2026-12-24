//! Where things are on this PC, asked of Windows itself.
//!
//! The Guard runs as SYSTEM, and its installer with admin rights, but environment variables such as
//! ProgramFiles or SystemRoot can be set by any program of the person's. So nothing here trusts
//! them, and Windows' own tools are always started by their full path, never searched for.

use std::path::PathBuf;

/// A folder or file set by a test. Installed copies on Windows never look at these.
pub fn for_tests(name: &str) -> Option<PathBuf> {
    if cfg!(all(windows, not(test), not(debug_assertions))) {
        return None;
    }
    std::env::var_os(name).map(PathBuf::from)
}

/// C:\Program Files
#[cfg(windows)]
pub fn program_files() -> PathBuf {
    use std::os::windows::ffi::OsStringExt;
    use windows_sys::Win32::System::Com::CoTaskMemFree;
    use windows_sys::Win32::UI::Shell::{FOLDERID_ProgramFiles, SHGetKnownFolderPath};
    let mut out: *mut u16 = std::ptr::null_mut();
    // SAFETY: Windows hands back a null-terminated string it allocated, copied here and then freed.
    unsafe {
        let ok = SHGetKnownFolderPath(&FOLDERID_ProgramFiles, 0, std::ptr::null_mut(), &mut out) >= 0 && !out.is_null();
        let path = ok.then(|| {
            let len = (0..).take_while(|&i| *out.add(i) != 0).count();
            PathBuf::from(std::ffi::OsString::from_wide(std::slice::from_raw_parts(out, len)))
        });
        CoTaskMemFree(out as _);
        path.unwrap_or_else(|| PathBuf::from("C:\\Program Files"))
    }
}

#[cfg(windows)]
fn ask(f: unsafe extern "system" fn(*mut u16, u32) -> u32, otherwise: &str) -> PathBuf {
    use std::os::windows::ffi::OsStringExt;
    let mut buf = [0u16; 512];
    // SAFETY: Windows writes at most the length it is given.
    let n = unsafe { f(buf.as_mut_ptr(), buf.len() as u32) } as usize;
    if n == 0 || n > buf.len() {
        return PathBuf::from(otherwise);
    }
    PathBuf::from(std::ffi::OsString::from_wide(&buf[..n]))
}

/// C:\Windows
#[cfg(windows)]
pub fn windows() -> PathBuf {
    ask(windows_sys::Win32::System::SystemInformation::GetSystemWindowsDirectoryW, "C:\\Windows")
}

/// C:\Windows\System32
#[cfg(windows)]
pub fn system32() -> PathBuf {
    ask(windows_sys::Win32::System::SystemInformation::GetSystemDirectoryW, "C:\\Windows\\System32")
}

/// One of Windows' own command line tools, like "netsh.exe", with no window of its own.
#[cfg(windows)]
pub fn tool(name: &str) -> std::process::Command {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let mut c = std::process::Command::new(system32().join(name));
    c.creation_flags(CREATE_NO_WINDOW);
    c
}
