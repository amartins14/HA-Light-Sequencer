"""Test lights for test_ha.py: HS and color temperature, recording every command."""
from homeassistant.components.light import ATTR_BRIGHTNESS, ATTR_COLOR_TEMP_KELVIN, ATTR_HS_COLOR, ColorMode, LightEntity

COMMANDS = []  # (entity_id, service, kwargs, user_id)


async def async_setup_platform(hass, config, async_add_entities, discovery_info=None):
    async_add_entities([FakeLight(name) for name in ("My sofa", "My tv", "My bed")])


class FakeLight(LightEntity):
    _attr_supported_color_modes = {ColorMode.HS, ColorMode.COLOR_TEMP}
    _attr_min_color_temp_kelvin = 2000
    _attr_max_color_temp_kelvin = 6500
    _attr_should_poll = False

    def __init__(self, name):
        self._attr_name = name
        self._attr_unique_id = f"fake_{name.lower().replace(' ', '_')}"
        self._attr_is_on = False
        self._attr_brightness = 128
        self._attr_color_mode = ColorMode.COLOR_TEMP
        self._attr_color_temp_kelvin = 3000
        self._attr_hs_color = None

    async def async_turn_on(self, **kwargs):
        COMMANDS.append((self.entity_id, "turn_on", kwargs, self._context and self._context.user_id))
        self._attr_is_on = True
        if ATTR_BRIGHTNESS in kwargs:
            self._attr_brightness = kwargs[ATTR_BRIGHTNESS]
        if ATTR_HS_COLOR in kwargs:
            self._attr_color_mode, self._attr_hs_color = ColorMode.HS, kwargs[ATTR_HS_COLOR]
        if ATTR_COLOR_TEMP_KELVIN in kwargs:
            self._attr_color_mode, self._attr_color_temp_kelvin = ColorMode.COLOR_TEMP, kwargs[ATTR_COLOR_TEMP_KELVIN]
            self._attr_hs_color = None
        self.async_write_ha_state()

    async def async_turn_off(self, **kwargs):
        COMMANDS.append((self.entity_id, "turn_off", kwargs, self._context and self._context.user_id))
        self._attr_is_on = False
        self.async_write_ha_state()
