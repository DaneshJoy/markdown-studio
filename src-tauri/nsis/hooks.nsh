; Markdown Studio NSIS hooks.
; Gives associated Markdown documents (and only those) their own MD file icon
; instead of the application executable icon that Tauri's default template uses.

!macro NSIS_HOOK_POSTINSTALL
  ; Tauri registers each extension under the ProgID "Markdown Document" with
  ; DefaultIcon pointing at the app exe. Point it at the installed MD icon.
  WriteRegStr SHCTX "Software\Classes\Markdown Document\DefaultIcon" "" "$\"$INSTDIR\file-icon.ico$\",0"

  ; Tell Explorer that file associations and icons changed.
  System::Call "shell32::SHChangeNotify(i,i,i,i) (0x08000000, 0x1000, 0, 0)"
!macroend
