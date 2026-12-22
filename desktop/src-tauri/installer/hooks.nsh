; Study Shrub installer extras. Tauri includes this file near the top of its installer script.

; Replace the "Nullsoft Install System" credit line at the bottom of every page.
BrandingText "Study Shrub"

; Points one shortcut at this install, if the shortcut is there. Used for the desktop, the Start
; menu and the taskbar pin, under both the old and new names, so whatever you click opens the
; copy that was just installed (with its icon), not an older copy somewhere else.
; Rewriting the file in place keeps a taskbar pin pinned.
!macro STUDYSHRUB_RETARGET LNK
  IfFileExists "${LNK}" 0 +2
    CreateShortcut "${LNK}" "$INSTDIR\${MAINBINARYNAME}.exe" "" "$INSTDIR\${MAINBINARYNAME}.exe" 0
!macroend
; An old "Lock In" shortcut on the desktop or in Start becomes a "Study Shrub" one.
!macro STUDYSHRUB_RENAME OLD NEW
  IfFileExists "${OLD}" 0 +3
    CreateShortcut "${NEW}" "$INSTDIR\${MAINBINARYNAME}.exe" "" "$INSTDIR\${MAINBINARYNAME}.exe" 0
    Delete "${OLD}"
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; The app used to be called "Lock In". Its files lived in their own folder with their own Start menu
  ; and desktop shortcuts and an entry in Installed apps. The first Study Shrub install (usually a quiet
  ; update) clears those away so there's one copy. Saves and settings are kept: they live in the app's
  ; data folder, which is named after the identifier (app.lockin.desktop) and is never touched here.
  StrCmp "$INSTDIR" "$LOCALAPPDATA\Lock In" lockin_done
  IfFileExists "$LOCALAPPDATA\Lock In\Lock In.exe" 0 lockin_done
    nsExec::Exec 'taskkill /F /IM "Lock In.exe"'
    Pop $0
    Sleep 500
    RMDir /r "$LOCALAPPDATA\Lock In"
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Lock In"
    DeleteRegKey HKCU "Software\lockin\Lock In"
  lockin_done:

  ; Camera models that rounds don't use (they were for picking a detector) no longer ship, and an
  ; update doesn't remove files on its own. They took about 150 MB.
  Delete "$INSTDIR\models\rfdetr-n-384.onnx"
  Delete "$INSTDIR\models\rfdetr-n-320.onnx"
  Delete "$INSTDIR\models\rfdetr-n-384-int8.onnx"
  Delete "$INSTDIR\models\nanodet-m15-320.onnx"
  Delete "$INSTDIR\models\nanodet-m15-416.onnx"
  Delete "$INSTDIR\models\yolox-nano-416.onnx"
  Delete "$INSTDIR\models\yolox-tiny-416.onnx"
  Delete "$INSTDIR\models\dfine-n-320.onnx"
  Delete "$INSTDIR\models\dfine-n-416.onnx"

  ; Strong blocking's driver no longer comes with the app: it's fetched only when someone turns strong
  ; mode on. A Guard already in strong mode has its own copy in Program Files and keeps it.
  Delete "$INSTDIR\WinDivert.dll"
  Delete "$INSTDIR\WinDivert64.sys"

  ; Old "Lock In" shortcuts become Study Shrub ones; existing Study Shrub ones are pointed here.
  !insertmacro STUDYSHRUB_RENAME "$DESKTOP\Lock In.lnk" "$DESKTOP\${PRODUCTNAME}.lnk"
  !insertmacro STUDYSHRUB_RENAME "$SMPROGRAMS\Lock In.lnk" "$SMPROGRAMS\${PRODUCTNAME}.lnk"
  !insertmacro STUDYSHRUB_RETARGET "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Lock In.lnk"
  !insertmacro STUDYSHRUB_RETARGET "$DESKTOP\${PRODUCTNAME}.lnk"
  !insertmacro STUDYSHRUB_RETARGET "$SMPROGRAMS\${PRODUCTNAME}.lnk"
  !insertmacro STUDYSHRUB_RETARGET "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\${PRODUCTNAME}.lnk"

  ; Windows keeps a picture of each app's icon and doesn't notice when the program behind it
  ; changes. Tell it to look again, so the taskbar, Start and desktop show the new icon.
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0x1000, p 0, p 0)'
  IfFileExists "$SYSDIR\ie4uinit.exe" 0 +3
    nsExec::Exec '"$SYSDIR\ie4uinit.exe" -show'
    Pop $0
!macroend

; Uninstalling the app offers to take blocking off the PC too: the service, the driver and everything
; else the Guard added. Windows then asks for permission, since the Guard was installed with it. It
; asks first because installing a newer version by hand can run the old uninstaller, and then blocking
; should stay. An update never asks and never removes it.
!macro NSIS_HOOK_PREUNINSTALL
  StrCmp "$UpdateMode" "1" guard_done
  IfFileExists "$PROGRAMFILES64\Lock In Guard\lockin-guard.exe" 0 guard_done
  IfFileExists "$INSTDIR\lockin-guard.exe" 0 guard_done
  MessageBox MB_YESNO|MB_ICONQUESTION "Remove Study Shrub's blocking from this PC as well?$\n$\nChoose No if you're only reinstalling. Windows will ask for permission to remove it." /SD IDNO IDNO guard_done
    DetailPrint "Removing blocking"
    ExecShellWait "runas" "$INSTDIR\lockin-guard.exe" "uninstall" SW_HIDE
  guard_done:
!macroend
