# Silizap AI IoT Connect Kit

This repository contains the public onboarding CLI and AI Skill.

## CLI

Requires Node.js 18 or newer.



```powershell
$env:SZ_API_URL="http://49.232.49.127:8000/api/v2"
node .\cli\bin\sz.js init --task <task-id>
node .\cli\bin\sz.js pair <pairing-code>
node .\cli\bin\sz.js provision --serial <IMEI-or-MAC> --json
```

Device credentials are generated at runtime and are never included in this repository.

## Skill

Copy `skills/silizap-iot/SKILL.md` into the Skill directory supported by your local AI tool.

Do not commit platform passwords, MQTT passwords, device tokens, `.env` files, or credential files.
