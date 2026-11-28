"""One entry, no options: sequences are edited in the Sequences panel."""
from homeassistant import config_entries

from .const import DOMAIN


class LightSequencerFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        if user_input is not None:
            return self.async_create_entry(title="Light Sequencer", data={})
        return self.async_show_form(step_id="user")
