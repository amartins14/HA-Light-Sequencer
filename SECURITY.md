# Security policy

## Reporting a vulnerability

Please report privately through GitHub: **Security → Report a vulnerability** on this repository.
Don't open a public issue for something that lets a user control lights they shouldn't. Include
the Home Assistant version, the Light Sequencer version, and the steps that show the problem.

## Supported versions

Only the latest release gets fixes. Light Sequencer needs Home Assistant 2026.10 or newer and is
tested on 2026.10.1 and 2026.12.0.

## What Light Sequencer does and doesn't protect

- **Editing is for administrators only:** creating, changing and deleting effects and sequences,
  and saving the floor plan.
- **Playing:** other signed-in users play and stop sequences on the lights they can control; the
  rest of a sequence's lights are left alone. They are refused only when they can control none of
  them. Lights they name themselves, and lights they pick for an effect, must all be ones they
  can control.
- **Seeing:** in the panel, users who aren't administrators get the sequences that cover a light
  they can read, and only the floor plans that contain a light they can see. The popup section
  is offered only for a light they can read.
- **Only for automations** hides an effect or sequence from the panel's Play tab, light popups and
  select entities. It is not a permission: its ID or name still starts it.
- **Select entities** are ordinary Home Assistant entities, so who can see them and their
  attributes is decided by Home Assistant, not by Light Sequencer.
- Light commands and restores run as the user who started or stopped them, so Home Assistant's
  permissions and integrations that limit service calls still apply.
- Automations and scripts without a user can start and stop any sequence, like Home Assistant's
  own light actions.
- **Floor plan pictures** are not private: Home Assistant serves uploaded pictures and `/local/`
  files to anyone who has the address, without signing in.
