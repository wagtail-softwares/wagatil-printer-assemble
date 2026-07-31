Set objShell = CreateObject("WScript.Shell")

Dim scriptDir
scriptDir = Left(WScript.ScriptFullName, InStrRev(WScript.ScriptFullName, "\"))

' Start ONLY the backend server silently (no window at all)
' The server also serves the React UI from the /dist folder
objShell.Run "cmd /c cd /d """ & scriptDir & "server"" && node server.js", 0, False

' Wait 4 seconds for server to fully start
WScript.Sleep 4000

' Open the application in the default browser (port 5500 = server port)
objShell.Run "http://localhost:5500"
