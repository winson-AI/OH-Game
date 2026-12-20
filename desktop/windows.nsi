; A per-user install. The game runs in the default browser with no local server.
Unicode true
RequestExecutionLevel user
SetCompressor /SOLID lzma
Name "OH-Game"
OutFile "OH-Game-setup.exe"
InstallDir "$LOCALAPPDATA\Programs\OH-Game"
Icon "OH-Game.ico"
UninstallIcon "OH-Game.ico"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "OH-Game"
VIAddVersionKey "FileDescription" "OH-Game offline browser edition"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "OH-Game contributors"

!include "MUI2.nsh"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_FUNCTION "LaunchGame"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "SimpChinese"

!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\OH-Game"
Section
  SetOutPath "$INSTDIR"
  File "OH-Game.html"
  File "OH-Game.ico"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\OH-Game.lnk" "$INSTDIR\OH-Game.html" "" "$INSTDIR\OH-Game.ico"
  CreateShortcut "$DESKTOP\OH-Game.lnk" "$INSTDIR\OH-Game.html" "" "$INSTDIR\OH-Game.ico"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayName" "OH-Game"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\OH-Game.ico"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoRepair" 1
SectionEnd

Function LaunchGame
  ExecShell "open" "$INSTDIR\OH-Game.html"
FunctionEnd

Section "Uninstall"
  Delete "$SMPROGRAMS\OH-Game.lnk"
  Delete "$DESKTOP\OH-Game.lnk"
  Delete "$INSTDIR\OH-Game.html"
  Delete "$INSTDIR\OH-Game.ico"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${UNINSTALL_KEY}"
SectionEnd
