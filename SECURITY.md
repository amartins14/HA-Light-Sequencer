# Security policy

## Reporting a vulnerability

Please report privately through GitHub: **Security → Report a vulnerability** on this repository.
Don't open a public issue for something that lets a user control lights they shouldn't. Include
the Home Assistant version, the Light Sequencer version, and the steps that show the problem.

## Supported versions

Only the latest release gets fixes. Light Sequencer is tested on Home Assistant 2026.10 and 2026.11.

## What Light Sequencer does and doesn't protect

- Editing sequences and groups is for administrators only (the panel and its websocket commands).
- Anyone signed in can see, in a light's popup, the sequences covering lights they can read, and
  start or stop a sequence only if they may control **every** light it touches.
- Light commands and restores run as the user who started or stopped them, so Home Assistant's
  permissions and integrations that limit service calls still apply.
- Automations and scripts without a user can start and stop any sequence, like Home Assistant's
  own light actions.
