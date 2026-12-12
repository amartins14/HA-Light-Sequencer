"""Effects and sequences: validation, references, how parts resolve to lights, and the migration
from the old five-level store."""
import logging

import pytest

from conftest import model

SequenceError = model.SequenceError


def topo():
    return model.Topology(
        light_areas={"light.my_sofa": "living", "light.my_tv": "living", "light.my_strip": "living",
                     "light.my_bed": "bedroom", "light.my_desk": "office", "light.my_loose": None},
        areas={"living": {"name": "Living", "floor_id": "ground"}, "bedroom": {"name": "Bedroom", "floor_id": "first"},
               "office": {"name": "Office", "floor_id": "first"}},
        floors={"ground": {"name": "Ground"}, "first": {"name": "First"}},
        names={"light.my_sofa": "Sofa"})


RED = {"mode": "hs", "hs": [0, 100], "brightness": 80, "transition": 1, "hold": 2}
WARM = {"mode": "color_temp", "kelvin": 2700, "brightness": 50, "transition": 0.5, "hold": 0}


@pytest.fixture
def lib():
    """Two effects; a chase, a living room sequence that plays it, a bedroom and an office one."""
    t, lib = topo(), model.Library()
    red = lib.save("effects", {"id": None, "name": "Red pulse", "steps": [RED, {**RED, "mode": "off"}], "loop": True}, t)
    warm = lib.save("effects", {"name": "Warm", "steps": [WARM]}, t)
    chase = lib.save("sequences", {"name": "Chase", "parts": [
        {"effect": red["id"], "lights": ["light.my_sofa", "light.my_strip", "light.my_tv"], "mode": "stagger", "offset": 0.5}]}, t)
    living = lib.save("sequences", {"name": "Party", "parts": [
        {"sequence": chase["id"]}, {"effect": warm["id"], "lights": ["light.my_tv"]}]}, t)
    bedroom = lib.save("sequences", {"name": "Calm", "parts": [{"effect": warm["id"], "areas": ["bedroom"]}]}, t)
    office = lib.save("sequences", {"name": "Focus", "parts": [{"effect": red["id"], "areas": ["office"]}]}, t)
    lib.ids = {"Red pulse": red["id"], "Warm": warm["id"], "chase": chase["id"], "living": living["id"],
               "bedroom": bedroom["id"], "office": office["id"]}
    return lib


def test_steps_are_validated_and_become_light_calls():
    assert model.service_call(model.clean_step(RED)) == (
        "turn_on", {"transition": 1.0, "brightness_pct": 80, "hs_color": [0.0, 100.0]})
    assert model.service_call(model.clean_step({"mode": "rgb", "rgb": [255, 0, 10], "transition": 0})) == (
        "turn_on", {"transition": 0.0, "brightness_pct": 100, "rgb_color": [255, 0, 10]})
    assert model.service_call(model.clean_step(WARM))[1]["color_temp_kelvin"] == 2700
    assert model.service_call(model.clean_step({"mode": "brightness", "brightness": 10})) == (
        "turn_on", {"transition": 1.0, "brightness_pct": 10})
    assert model.service_call(model.clean_step({"mode": "off", "transition": 2})) == ("turn_off", {"transition": 2.0})
    for bad in ({"mode": "disco"}, {"mode": "hs", "hs": [400, 0]}, {"mode": "rgb", "rgb": [1, 2]},
                {**RED, "brightness": 0}, {**RED, "hold": -1}, {**RED, "transition": float("nan")},
                {**RED, "hold": True}, {"mode": "color_temp", "kelvin": 50}):
        with pytest.raises(SequenceError):
            model.clean_step(bad)


def test_effect_rules():
    t, lib = topo(), model.Library()
    with pytest.raises(SequenceError, match="step"):
        lib.save("effects", {"name": "Empty", "steps": []}, t)
    with pytest.raises(SequenceError, match="at least"):
        lib.save("effects", {"name": "Flood", "loop": True, "steps": [{"mode": "off", "transition": 0}]}, t)
    with pytest.raises(SequenceError, match="name"):
        lib.save("effects", {"name": "  ", "steps": [RED]}, t)
    saved = lib.save("effects", {"name": "  Slow   fade ", "steps": [RED], "lights": ["light.my_bed"]}, t)
    assert saved["name"] == "Slow fade" and saved["on_finish"] == "keep" and saved["loop"] is False
    assert "lights" not in saved and saved["id"].startswith("ef_")
    again = lib.save("effects", {**saved, "name": "Renamed"}, t)
    assert again["id"] == saved["id"] and len(lib.data["effects"]) == 1
    with pytest.raises(SequenceError, match="no longer exists"):
        lib.save("effects", {**saved, "id": "ef_gone"}, t)


def test_effects_play_on_the_lights_they_are_started_on(lib):
    t = topo()
    with pytest.raises(SequenceError, match="Choose the lights"):
        lib.resolve(lib.ids["Red pulse"], t)
    resolved = lib.resolve(lib.ids["Red pulse"], t, ["light.my_desk"])
    assert resolved["level"] == "light" and resolved["target"] == "light.my_desk" and set(resolved["plan"]) == {"light.my_desk"}


def test_part_validation(lib):
    t = topo()
    red = lib.ids["Red pulse"]
    for parts, message in (([], "at least one part"), ([{"effect": "ef_nope", "house": True}], "pick an effect"),
                           ([{"effect": red}], "choose where"), ([{"effect": red, "lights": ["light.my_nope"]}], "unknown light"),
                           ([{"effect": red, "areas": ["attic"]}], "room"), ([{"effect": red, "floors": ["roof"]}], "floor"),
                           ([{"effect": red, "house": True, "mode": "random"}], "together"),
                           ([{"sequence": "sq_nope"}], "pick a sequence")):
        with pytest.raises(SequenceError, match=message):
            lib.save("sequences", {"name": "X", "parts": parts}, t)
    with pytest.raises(SequenceError, match="itself"):
        lib.save("sequences", {"id": lib.ids["chase"], "name": "Chase", "parts": [{"sequence": lib.ids["living"]}]}, t)
    saved = lib.save("sequences", {"name": "X", "parts": [{"effect": red, "house": True, "mode": "sync", "offset": 9}]}, t)
    assert saved["parts"][0] == {"effect": red, "lights": [], "areas": [], "floors": [], "house": True,
                                 "mode": "sync", "offset": 0.0}


def test_one_after_another_follows_the_listed_order(lib):
    plan = lib.resolve(lib.ids["chase"], topo())["plan"]
    assert {e: offset for e, (_, offset) in plan.items()} == {"light.my_sofa": 0.0, "light.my_strip": 0.5, "light.my_tv": 1.0}


def test_a_light_beats_its_room_and_a_later_part_wins_a_tie(lib):
    t = topo()
    plan = lib.resolve(lib.ids["living"], t)["plan"]
    assert set(plan) == {"light.my_sofa", "light.my_strip", "light.my_tv"}
    assert plan["light.my_tv"][0]["name"] == "Warm" and plan["light.my_tv"][1] == 0.0
    assert plan["light.my_strip"][0]["name"] == "Red pulse" and plan["light.my_strip"][1] == 0.5
    evening = lib.save("sequences", {"name": "Evening", "parts": [
        {"effect": lib.ids["Warm"], "areas": ["living"]},  # The room...
        {"effect": lib.ids["Red pulse"], "house": True},  # ...beats the house, though it comes first.
        {"effect": lib.ids["Red pulse"], "floors": ["first"]},
        {"effect": lib.ids["Warm"], "floors": ["first"]}]}, t)  # Same choice, later part wins.
    plan = {e: effect["name"] for e, (effect, _) in lib.resolve(evening["id"], t)["plan"].items()}
    assert plan == {"light.my_sofa": "Warm", "light.my_tv": "Warm", "light.my_strip": "Warm", "light.my_bed": "Warm",
                    "light.my_desk": "Warm", "light.my_loose": "Red pulse"}


def test_a_played_sequence_keeps_its_own_choices(lib):
    t = topo()
    house = lib.save("sequences", {"name": "House", "parts": [
        {"effect": lib.ids["Red pulse"], "house": True}, {"sequence": lib.ids["bedroom"]}]}, t)
    plan = lib.resolve(house["id"], t)["plan"]
    assert plan["light.my_bed"][0]["name"] == "Warm" and plan["light.my_desk"][0]["name"] == "Red pulse"


def test_a_sequence_can_be_started_on_some_of_its_lights(lib):
    t = topo()
    assert set(lib.resolve(lib.ids["chase"], t, ["light.my_tv"])["plan"]) == {"light.my_tv"}
    with pytest.raises(SequenceError, match="doesn't play on light.my_bed"):
        lib.resolve(lib.ids["chase"], t, ["light.my_bed"])


def test_placement(lib):
    t = topo()
    place = lambda parts: lib.placement(lib.save("sequences", {"name": "P", "parts": parts}, t)["id"], t)  # noqa: E731
    red = lib.ids["Red pulse"]
    assert place([{"effect": red, "lights": ["light.my_desk"]}]) == ("light", "light.my_desk")
    assert place([{"effect": red, "lights": ["light.my_sofa", "light.my_tv"]}]) == ("room", "living")
    assert place([{"effect": red, "areas": ["office"], "lights": ["light.my_bed"]}]) == ("floor", "first")
    assert place([{"effect": red, "floors": ["first"]}]) == ("floor", "first")
    assert place([{"effect": red, "floors": ["first", "ground"]}]) == ("house", "house")
    assert place([{"effect": red, "lights": ["light.my_loose", "light.my_desk"]}]) == ("house", "house")
    assert place([{"sequence": lib.ids["bedroom"]}, {"sequence": lib.ids["office"]}]) == ("floor", "first")
    assert lib.resolve(lib.ids["living"], t)["level"] == "room"


def test_popup_lists_sequences_covering_the_light_then_effects(lib):
    t = topo()
    lib.save("sequences", {"name": "All", "parts": [{"effect": lib.ids["Warm"], "house": True}]}, t)
    bed = {row["level"]: row for row in lib.for_light("light.my_bed", t)}
    assert [s["name"] for s in bed["room"]["sequences"]] == ["Calm"] and bed["room"]["name"] == "Bedroom"
    assert [s["name"] for s in bed["house"]["sequences"]] == ["All"]
    assert [s["name"] for s in bed["effect"]["sequences"]] == ["Red pulse", "Warm"]
    assert [row["level"] for row in lib.for_light("light.my_tv", t)] == ["room", "house", "effect"]
    tv_room = lib.for_light("light.my_tv", t)[0]
    assert [s["name"] for s in tv_room["sequences"]] == ["Chase", "Party"]


def test_items_in_use_cannot_be_deleted(lib):
    with pytest.raises(SequenceError, match="Chase"):
        lib.delete("effects", lib.ids["Red pulse"])
    with pytest.raises(SequenceError, match="Party"):
        lib.delete("sequences", lib.ids["chase"])
    lib.delete("sequences", lib.ids["living"])
    lib.delete("sequences", lib.ids["chase"])
    with pytest.raises(SequenceError):
        lib.delete("sequences", lib.ids["chase"])


def test_targets_for_entities(lib):
    t = topo()
    lib.save("sequences", {"name": "Desk", "parts": [{"effect": lib.ids["Warm"], "lights": ["light.my_desk"]}]}, t)
    rows = {(level, target): (name, ids) for level, target, name, ids in lib.targets(t)}
    assert rows[("house", "house")] == ("House", [])
    assert rows[("room", "living")] == ("Living", [lib.ids["chase"], lib.ids["living"]])
    assert rows[("light", "light.my_desk")][1] and ("light", "light.my_bed") not in rows
    assert ("floor", "first") not in rows


def test_stored_data_round_trips(lib):
    copy = model.Library(lib.data)
    assert copy.data == lib.data
    assert model.Library({"effects": {"x": "junk"}, "other": 1}).data["effects"] == {}


def old_store():
    """The five-level store that 0.6 and earlier saved."""
    red = {"id": "ls_red", "name": "Red pulse", "effect": "flow", "loop": True, "on_finish": "keep",
           "lights": [], "steps": [model.clean_step(RED)], "params": {}, "system": False}
    warm = {"id": "ls_warm", "name": "Warm", "effect": "flow", "loop": False, "on_finish": "keep",
            "lights": ["light.my_bed", "light.my_tv"], "steps": [model.clean_step(WARM)], "params": {}, "system": False}
    return {
        "light_sequences": {"ls_red": red, "ls_warm": warm},
        "light_groups": {"lg_strip": {"id": "lg_strip", "name": "Strip", "area_id": "living",
                                      "lights": ["light.my_sofa", "light.my_strip", "light.my_tv"]}},
        "room_groups": {"rg_wing": {"id": "rg_wing", "name": "Wing", "areas": ["bedroom", "office"]}},
        "group_sequences": {"gs_chase": {"id": "gs_chase", "name": "Chase", "group_id": "lg_strip",
                                         "light_sequence": "ls_red", "mode": "stagger", "offset": 0.5, "system": False}},
        "room_sequences": {
            "rs_party": {"id": "rs_party", "name": "Party", "area_id": "living", "system": False,
                         "assignments": {"light:light.my_tv": "ls_warm", "group:lg_strip": "gs_chase"}},
            "rs_calm": {"id": "rs_calm", "name": "Calm", "area_id": "bedroom", "system": True,
                        "assignments": {"light:light.my_bed": "ls_warm"}},
            "rs_focus": {"id": "rs_focus", "name": "Focus", "area_id": "office", "system": False,
                         "assignments": {"light:light.my_desk": "ls_red"}}},
        "room_group_sequences": {"rgs_wing": {"id": "rgs_wing", "name": "Wing night", "room_group": "rg_wing",
                                              "rooms": {"bedroom": "rs_calm", "office": "rs_focus"}, "system": False}},
        "house_sequences": {"hs_all": {"id": "hs_all", "name": "Evening", "system": False, "parts": {
            "room:office": "rs_calm_office", "room_group:rg_wing": "rgs_wing", "room:living": "rs_party"}}},
    }


def test_migration_keeps_every_id_and_what_it_plays():
    t = topo()
    old = old_store()
    old["room_sequences"]["rs_calm_office"] = {"id": "rs_calm_office", "name": "Office calm", "area_id": "office",
                                               "system": False, "assignments": {"light:light.my_desk": "ls_warm"}}
    lib = model.Library(model.migrate_v1(old))
    assert set(lib.data["sequences"]) == {"ls_warm", "gs_chase", "rs_party", "rs_calm", "rs_focus", "rs_calm_office",
                                          "rgs_wing", "hs_all"}
    assert "ls_red" in lib.data["effects"] and "ls_warm" not in lib.data["effects"]
    warm_effect = lib.data["sequences"]["ls_warm"]["parts"][0]["effect"]
    assert lib.data["effects"][warm_effect]["name"] == "Warm" and "lights" not in lib.data["effects"][warm_effect]
    names = lambda sid: {e: (effect["name"], offset) for e, (effect, offset) in lib.resolve(sid, t)["plan"].items()}  # noqa: E731
    # A paired light sequence plays on its lights, and on one of them when started there.
    assert names("ls_warm") == {"light.my_bed": ("Warm", 0.0), "light.my_tv": ("Warm", 0.0)}
    assert set(lib.resolve("ls_warm", t, ["light.my_tv"])["plan"]) == {"light.my_tv"}
    assert set(lib.resolve("ls_red", t, ["light.my_desk"])["plan"]) == {"light.my_desk"}
    assert names("gs_chase") == {"light.my_sofa": ("Red pulse", 0.0), "light.my_strip": ("Red pulse", 0.5),
                                 "light.my_tv": ("Red pulse", 1.0)}
    assert names("rs_party")["light.my_tv"] == ("Warm", 0.0)  # The light's own choice still beats its group.
    assert lib.data["sequences"]["rs_calm"]["system"] is True
    assert names("rgs_wing") == {"light.my_bed": ("Warm", 0.0), "light.my_desk": ("Red pulse", 0.0)}
    assert names("hs_all")["light.my_desk"] == ("Warm", 0.0)  # The room's own choice still beats its room group.
    assert set(names("hs_all")) == {"light.my_bed", "light.my_desk", "light.my_sofa", "light.my_strip", "light.my_tv"}
    assert lib.placement("rs_party", t) == ("room", "living") and lib.placement("rgs_wing", t) == ("floor", "first")
    assert lib.placement("ls_warm", t) == ("house", "house")
    assert model.migrate_v1(None) == {"effects": {}, "sequences": {}}


def test_floor_plan_layout_is_checked():
    layout = model.clean_layout({"plans": {"ground": {"image": " /local/plan.png ",
                                                      "positions": {"light.my_sofa": [12.345, 100]}}}})
    assert layout == {"plans": {"ground": {"image": "/local/plan.png", "positions": {"light.my_sofa": [12.35, 100]}}}}
    assert model.clean_layout({}) == {"plans": {}}
    for bad in ({"plans": {"g": {"positions": {"light.x": [101, 0]}}}},
                {"plans": {"g": {"positions": {"not an entity": [1, 1]}}}},
                {"plans": {"g": {"positions": {"light.x": [1]}}}},
                {"plans": {"g": {"image": "javascript:alert(1)"}}},
                {"plans": {"": {}}}, []):
        with pytest.raises(SequenceError):
            model.clean_layout(bad)


def test_floor_plan_pictures_must_be_local_paths():
    for good in ("/api/image/serve/abc123/512x512", "/local/plan.png", " /local/a b.png "):
        assert model.clean_layout({"plans": {"g": {"image": good}}})["plans"]["g"]["image"] == good.strip()
    for bad in ("//evil/x.png", "https://x/y.png", "http://x/y.png", "/\\evil/x.png", "/\\t/evil/x.png", "local/plan.png"):
        with pytest.raises(SequenceError):
            model.clean_layout({"plans": {"g": {"image": bad}}})


def test_stored_layout_with_external_picture_is_kept_without_it(caplog):
    stored = {"plans": {"a": {"image": "https://x/y.png", "positions": {"light.my_sofa": [10, 20]}},
                        "b": {"image": "/local/b.png", "positions": {"light.my_tv": [30, 40]}}}}
    with caplog.at_level(logging.WARNING):
        layout = model.clean_layout(stored, drop_bad_images=True)
    assert layout["plans"]["a"] == {"image": None, "positions": {"light.my_sofa": [10, 20]}}
    assert layout["plans"]["b"] == {"image": "/local/b.png", "positions": {"light.my_tv": [30, 40]}}
    assert any("dropped the picture" in r.message for r in caplog.records)


def test_floor_plan_pictures_reject_control_characters_and_backslashes():
    tab, lf, cr = chr(9), chr(10), chr(13)
    bad = [f"/{tab}/evil/x.png", f"/{lf}/evil/x.png", f"/{cr}/evil/x.png", f"/{tab}{lf}{cr}/evil/x.png",
           f"/local/a{tab}b.png", f"/local/a{lf}", f"/local/a{chr(0)}b.png", f"/local/a{chr(127)}b.png",
           "/local\\evil.png", "/a/\\b.png"]
    for image in bad:
        with pytest.raises(SequenceError):
            model.clean_layout({"plans": {"g": {"image": image}}})
    stored = {"plans": {"a": {"image": bad[0], "positions": {"light.my_sofa": [10, 20]}},
                        "b": {"image": "/local/b.png", "positions": {}}}}
    layout = model.clean_layout(stored, drop_bad_images=True)
    assert layout["plans"]["a"] == {"image": None, "positions": {"light.my_sofa": [10, 20]}}
    assert layout["plans"]["b"]["image"] == "/local/b.png"
    for good in ("/local/floorplan.png", "/api/image/serve/abc/512x512"):
        assert model.clean_layout({"plans": {"g": {"image": good}}})["plans"]["g"]["image"] == good
