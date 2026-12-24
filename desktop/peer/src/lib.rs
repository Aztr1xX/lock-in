//! Who is on the other end of a connection inside this PC.
//!
//! The app and the Guard talk over 127.0.0.1, which every program can reach. Windows knows which
//! process owns each end, so:
//!   - the Guard asks `caller` who is talking, and only listens to the programs it knows;
//!   - the app asks `is_service` whether the program answering really is the Guard's service, so
//!     something pretending to be the Guard gets neither the control key nor believed.
//!
//! Only IPv4: that is all the Guard listens on.

#![cfg_attr(not(windows), allow(unused_variables))]

use std::net::SocketAddr;
use std::path::PathBuf;

/// A program that connected to us.
#[derive(Debug, Clone)]
pub struct Caller {
    pub pid: u32,
    pub exe: PathBuf,
    /// It runs with admin rights that are switched on, so it could do anything the Guard can anyway.
    pub admin: bool,
}

/// The program at the far end of a connection we accepted: `theirs` is its address, `ours` the one it
/// connected to. None if Windows can't say, which must be taken as "nobody we know".
pub fn caller(theirs: SocketAddr, ours: SocketAddr) -> Option<Caller> {
    #[cfg(windows)]
    {
        win::caller(theirs, ours)
    }
    #[cfg(not(windows))]
    {
        None
    }
}

/// Whether the program listening on this port of 127.0.0.1 is the Windows service `name`. Only an
/// admin can add a service, so nothing else can pass for it. None if Windows wouldn't say.
pub fn is_service(name: &str, port: u16) -> Option<bool> {
    #[cfg(windows)]
    {
        win::is_service(name, port)
    }
    #[cfg(not(windows))]
    {
        None
    }
}

#[cfg(windows)]
mod win {
    use super::Caller;
    use std::net::{Ipv4Addr, SocketAddr};
    use std::os::windows::ffi::OsStringExt;
    use windows_sys::Win32::Foundation::{CloseHandle, GetLastError, ERROR_SERVICE_DOES_NOT_EXIST, HANDLE};
    use windows_sys::Win32::NetworkManagement::IpHelper::{
        GetExtendedTcpTable, MIB_TCPROW_OWNER_PID, MIB_TCPTABLE_OWNER_PID, MIB_TCP_STATE_ESTAB, TCP_TABLE_CLASS,
        TCP_TABLE_OWNER_PID_CONNECTIONS, TCP_TABLE_OWNER_PID_LISTENER,
    };
    use windows_sys::Win32::Networking::WinSock::AF_INET;
    use windows_sys::Win32::Security::{
        CheckTokenMembership, CreateWellKnownSid, DuplicateToken, SecurityIdentification, WinBuiltinAdministratorsSid,
        TOKEN_DUPLICATE, TOKEN_QUERY,
    };
    use windows_sys::Win32::System::Services::{
        CloseServiceHandle, OpenSCManagerW, OpenServiceW, QueryServiceStatusEx, SC_MANAGER_CONNECT, SC_STATUS_PROCESS_INFO,
        SERVICE_QUERY_STATUS, SERVICE_STATUS_PROCESS,
    };
    use windows_sys::Win32::System::Threading::{
        OpenProcess, OpenProcessToken, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
    };

    /// Closes a handle however the function ends.
    struct Handle(HANDLE);
    impl Drop for Handle {
        fn drop(&mut self) {
            // SAFETY: only ever made from a handle Windows just gave us.
            unsafe { CloseHandle(self.0) };
        }
    }

    /// One of Windows' lists of IPv4 connections, with the process that owns each.
    fn table(class: TCP_TABLE_CLASS) -> Vec<MIB_TCPROW_OWNER_PID> {
        let mut size = 0u32;
        for _ in 0..4 {
            // Room to spare, in case more connections open in between.
            let mut buf = vec![0u32; (size as usize).div_ceil(4) + 1024];
            size = (buf.len() * 4) as u32;
            let t = buf.as_mut_ptr() as *mut MIB_TCPTABLE_OWNER_PID;
            // SAFETY: Windows writes at most `size` bytes into the u32-aligned buffer, and the rows are
            // read only as far as it says it filled them in.
            unsafe {
                if GetExtendedTcpTable(t.cast(), &mut size, 0, AF_INET as u32, class, 0) == 0 {
                    return std::slice::from_raw_parts((*t).table.as_ptr(), (*t).dwNumEntries as usize).to_vec();
                }
            }
        }
        vec![]
    }

    /// Addresses and ports in the table are in network order, the port in the low two bytes.
    fn at(addr: u32, port: u32) -> (Ipv4Addr, u16) {
        (Ipv4Addr::from(addr.to_ne_bytes()), u16::from_be(port as u16))
    }

    pub fn caller(theirs: SocketAddr, ours: SocketAddr) -> Option<Caller> {
        let (SocketAddr::V4(theirs), SocketAddr::V4(ours)) = (theirs, ours) else { return None };
        // Their end of the connection has a row of its own: from them, to us.
        let pid = table(TCP_TABLE_OWNER_PID_CONNECTIONS)
            .iter()
            .find(|r| {
                r.dwState as i32 == MIB_TCP_STATE_ESTAB
                    && at(r.dwLocalAddr, r.dwLocalPort) == (*theirs.ip(), theirs.port())
                    && at(r.dwRemoteAddr, r.dwRemotePort) == (*ours.ip(), ours.port())
            })?
            .dwOwningPid;
        // SAFETY: plain Win32 calls with buffers that outlive them; every handle is closed by Handle.
        unsafe {
            let p = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
            if p.is_null() {
                return None;
            }
            let p = Handle(p);
            let mut buf = vec![0u16; 32 * 1024];
            let mut len = buf.len() as u32;
            if QueryFullProcessImageNameW(p.0, 0, buf.as_mut_ptr(), &mut len) == 0 {
                return None;
            }
            let exe = std::ffi::OsString::from_wide(&buf[..len as usize]).into();
            Some(Caller { pid, exe, admin: is_admin(&p) })
        }
    }

    /// Whether the process has the Administrators group switched on. A normal program of someone who is an
    /// admin doesn't: Windows switches it off until they say yes to its prompt.
    unsafe fn is_admin(process: &Handle) -> bool {
        let mut token: HANDLE = std::ptr::null_mut();
        if OpenProcessToken(process.0, TOKEN_QUERY | TOKEN_DUPLICATE, &mut token) == 0 {
            return false;
        }
        let token = Handle(token);
        let mut copy: HANDLE = std::ptr::null_mut();
        if DuplicateToken(token.0, SecurityIdentification, &mut copy) == 0 {
            return false;
        }
        let copy = Handle(copy);
        let mut sid = [0u32; 17]; // SECURITY_MAX_SID_SIZE is 68 bytes
        let mut size = std::mem::size_of_val(&sid) as u32;
        let sid = sid.as_mut_ptr().cast();
        let mut member = 0;
        CreateWellKnownSid(WinBuiltinAdministratorsSid, std::ptr::null_mut(), sid, &mut size) != 0
            && CheckTokenMembership(copy.0, sid, &mut member) != 0
            && member != 0
    }

    /// The process a service runs in now: 0 if it isn't running or there is no such service.
    fn service_pid(name: &str) -> Option<u32> {
        let wide: Vec<u16> = name.encode_utf16().chain(std::iter::once(0)).collect();
        // SAFETY: `wide` is null-terminated and outlives the calls; both handles are closed.
        unsafe {
            let m = OpenSCManagerW(std::ptr::null(), std::ptr::null(), SC_MANAGER_CONNECT);
            if m.is_null() {
                return None;
            }
            let s = OpenServiceW(m, wide.as_ptr(), SERVICE_QUERY_STATUS);
            let why = GetLastError();
            CloseServiceHandle(m);
            if s.is_null() {
                return (why == ERROR_SERVICE_DOES_NOT_EXIST).then_some(0);
            }
            let mut st: SERVICE_STATUS_PROCESS = std::mem::zeroed();
            let mut need = 0u32;
            let size = std::mem::size_of_val(&st) as u32;
            let ok = QueryServiceStatusEx(s, SC_STATUS_PROCESS_INFO, (&mut st as *mut SERVICE_STATUS_PROCESS).cast(), size, &mut need) != 0;
            CloseServiceHandle(s);
            ok.then_some(st.dwProcessId)
        }
    }

    pub fn is_service(name: &str, port: u16) -> Option<bool> {
        let service = service_pid(name)?;
        // More than one program can listen on a port in odd setups, so every one has to be the service.
        let owners: Vec<u32> = table(TCP_TABLE_OWNER_PID_LISTENER)
            .iter()
            .filter(|r| {
                let (ip, p) = at(r.dwLocalAddr, r.dwLocalPort);
                p == port && (ip.is_loopback() || ip.is_unspecified())
            })
            .map(|r| r.dwOwningPid)
            .collect();
        if owners.is_empty() {
            return None;
        }
        Some(service != 0 && owners.iter().all(|o| *o == service))
    }
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    use std::net::{TcpListener, TcpStream};

    #[test]
    fn a_caller_is_recognised_by_its_program() {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let _c = TcpStream::connect(l.local_addr().unwrap()).unwrap();
        let (s, from) = l.accept().unwrap();
        let who = caller(from, s.local_addr().unwrap()).unwrap();
        assert_eq!(who.pid, std::process::id());
        assert_eq!(who.exe.file_name(), std::env::current_exe().unwrap().file_name());
        // nobody is at an address that never connected
        assert!(caller("127.0.0.1:1".parse().unwrap(), s.local_addr().unwrap()).is_none());
    }

    #[test]
    fn a_program_that_isnt_the_service_doesnt_pass_for_it() {
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = l.local_addr().unwrap().port();
        assert_eq!(is_service("StudyShrubNoSuchService", port), Some(false));
        assert_eq!(is_service("EventLog", port), Some(false)); // a real service, but not the one listening
    }
}
