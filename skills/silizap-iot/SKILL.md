---
name: silizap-iot
description: Connect a user's hardware project to Silizap IoT through its official API and CLI. Use when the user asks to upload telemetry, create an IoT device, generate a read-only model or verify a Silizap connection.
---

# Silizap IoT onboarding

1. Inspect the current project and identify its hardware, runtime, existing network code, sensor fields and build/deploy command.
2. Preserve existing behavior. Propose the smallest telemetry-only change and show the files that will change before editing.
3. Ask the user to create or confirm a Silizap onboarding task and grant only the task permissions shown by the platform. Do not request an administrator key or put a device secret into source code, prompts or logs.
4. Use the official `sz` CLI with `--json` for machine-readable results. Run `sz init --task <id>`, then follow the browser pairing step and run `sz pair <code>` only after the user confirms the displayed project and scope.
5. Prefer HTTPS for a first sample and MQTT over TLS for a long-lived device. Send a versioned object with `message_id` and `data` when the runtime supports it. Keep unknown fields as raw data until the user confirms names and units.
6. Compile and run the existing test command. Deploy or flash hardware only after the user confirms the exact device and requested change.
7. Run `sz telemetry`, `sz status` and `sz doctor`. Treat a transport connection as incomplete until the platform reports a stored sample and the value can be read back.
8. Report changed files, test output, device status, first-sample time, dashboard URL if available, and unresolved fields. Never claim completion from a simulated sample.

## Important boundaries

- The platform supports data collection first. New devices start read-only.
- A 4G or Wi-Fi label describes connectivity, not the device schema. Do not infer units or controls from it.
- Do not use device-control, firmware, deletion or account-administration commands during onboarding.
- If a device is only reachable through a closed vendor cloud, explain that an authorized vendor API or local gateway is required.

## Automatic product and device provisioning

After pairing, identify the physical device IMEI, MAC, or vendor serial and run:

```bash
sz provision --serial <IMEI-or-MAC> --json
```

The platform returns the product ID, MQTT credentials, client ID, and SZ-JSON topics. Never commit or print runtime credentials. Store them only in local protected configuration. Use the returned topics exactly and verify a real property value can be read back from the platform.
