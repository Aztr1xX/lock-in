; Study Shrub installer extras. Tauri includes this file near the top of its installer script.

; Replace the "Nullsoft Install System" credit line at the bottom of every page.
BrandingText "Study Shrub"

; The app used to be called "Lock In". Its files lived in their own folder with their own Start menu
; and desktop shortcuts and an entry in Installed apps. The first Study Shrub install (usually a quiet
; update) clears those away so there's one copy. Saves and settings are kept: they live in the app's
; data folder, which is named after the identifier (app.lockin.desktop) and is never touched here.
!macro NSIS_HOOK_POSTINSTALL
  StrCmp "$INSTDIR" "$LOCALAPPDATA\Lock In" lockin_done
  IfFileExists "$LOCALAPPDATA\Lock In\Lock In.exe" 0 lockin_done
    nsExec::Exec 'taskkill /F /IM "Lock In.exe"'
    Pop $0
    Sleep 500
    RMDir /r "$LOCALAPPDATA\Lock In"
    Delete "$SMPROGRAMS\Lock In.lnk"
    Delete "$DESKTOP\Lock In.lnk"
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lock In"
    DeleteRegKey HKCU "Software\lockin\Lock In"
  lockin_done:
!macroend
