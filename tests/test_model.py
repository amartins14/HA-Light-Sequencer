"""Sequences at every level: validation, references and how they resolve to lights."""
import pytest

from conftest import model

SequenceError = model.SequenceError


def topo():
    return model.Topology(
        light_areas={"light.sofa": "living", "light.tv": "living", "light.strip": "living",
                     "light.bed": "bedroom", "light.desk": "office", "light.loose": None},
        areas={"living": {"name": "Living", "floor_id": "ground"}, "bedroom": {"name": "Bedroom", "floor_id": "first"},
               "office": {"name": "Office", "floor_id": "first"}},
        floors={"ground": {"name": "Ground"}, "first": {"name": "First"}},
        names={"light.sofa": "Sofa"})


RED = {"mode": "hs", "hs": [0, 100], "brightness": 80, "transition": 1, "hold": 2}
WARM = {"mode": "color_temp", "kelvin": 2700, "brightness": 50, "transition": 0.5, "hold": 0}


@pytest.fixture
def lib():
    """A small house: two light sequences, a group in the living room, rooms, a room group."""
    t, lib = topo(), model.Library()
    lib.save("light_sequences", {"id": None, "name": "Red pulse", "steps": [RED, {**RED, "mode": "off"}], "loop": True}, t)
    lib.save("light_sequences", {"name": "Warm", "steps": [WARM], "lights": ["light.bed", "light.tv"]}, t)
    ids = {s["name"]: s["id"] for s in lib.data["light_sequences"].values()}
    group = lib.save("light_groups", {"name": "Living strip", "lights": ["light.sofa", "light.strip", "light.tv"],
                                      "area_id": "living"}, t)
    chase = lib.save("group_sequences", {"name": "Chase", "group_id": group["id"], "light_sequence": ids["Red pulse"],
                                         "mode": "stagger", "offset": 0.5}, t)
    living = lib.save("room_sequences", {"name": "Party", "area_id": "living", "assignments": {
        f"group:{group['id']}": chase["id"], "light:light.tv": ids["Warm"]}}, t)
    bedroom = lib.save("room_sequences", {"name": "Calm", "area_id": "bedroom",
                                          "assignments": {"light:light.bed": ids["Warm"]}}, t)
    office = lib.save("room_sequences", {"name": "Focus", "area_id": "office",
                                         "assignments": {"light:light.desk": ids["Red pulse"]}}, t)
    rg = lib.save("room_groups", {"name": "Sleep wing", "areas": ["bedroom", "office"]}, t)
    lib.ids = {**ids, "group": group["id"], "chase": chase["id"], "living": living["id"], "bedroom": bedroom["id"],
               "office": office["id"], "rg": rg["id"]}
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


def test_light_sequence_rules():
    t, lib = topo(), model.Library()
    with pytest.raises(SequenceError, match="step"):
        lib.save("light_sequences", {"name": "Empty", "steps": []}, t)
    with pytest.raises(SequenceError, match="at least"):
        lib.save("light_sequences", {"name": "Flood", "loop": True, "steps": [{"mode": "off", "transition": 0}]}, t)
    with pytest.raises(SequenceError, match="Unknown light"):
        lib.save("light_sequences", {"name": "X", "steps": [RED], "lights": ["light.nope"]}, t)
    with pytest.raises(SequenceError, match="name"):
        lib.save("light_sequences", {"name": "  ", "steps": [RED]}, t)
    saved = lib.save("light_sequences", {"name": "  Slow   fade ", "steps": [RED]}, t)
    assert saved["name"] == "Slow fade" and saved["on_finish"] == "keep" and saved["loop"] is False
    again = lib.save("light_sequences", {**saved, "name": "Renamed"}, t)
    assert again["id"] == saved["id"] and len(lib.data["light_sequences"]) == 1
    with pytest.raises(SequenceError, match="no longer exists"):
        lib.save("light_sequences", {**saved, "id": "ls_gone"}, t)


def test_light_sequence_plays_on_given_or_paired_lights(lib):
    t = topo()
    warm = lib.resolve(lib.ids["Warm"], t)
    assert warm["level"] == "light" and set(warm["plan"]) == {"light.bed", "light.tv"}
    assert set(lib.resolve(lib.ids["Warm"], t, ["light.bed"])["plan"]) == {"light.bed"}
    with pytest.raises(SequenceError, match="Choose the lights"):
        lib.resolve(lib.ids["Red pulse"], t)  # Unpaired: needs lights.
    assert lib.resolve(lib.ids["Red pulse"], t, ["light.desk"])["target"] == "light.desk"


def test_group_sync_and_stagger(lib):
    t = topo()
    chase = lib.resolve(lib.ids["chase"], t)
    assert chase["level"] == "group" and chase["target"] == lib.ids["group"]
    assert {e: offset for e, (_, offset) in chase["plan"].items()} == {
        "light.sofa": 0.0, "light.strip": 0.5, "light.tv": 1.0}
    sync = lib.save("group_sequences", {"name": "Together", "group_id": lib.ids["group"],
                                        "light_sequence": lib.ids["Red pulse"], "mode": "sync", "offset": 3}, t)
    assert {o for _, o in lib.resolve(sync["id"], t)["plan"].values()} == {0.0}


def test_room_light_choice_beats_its_group(lib):
    plan = lib.resolve(lib.ids["living"], topo())["plan"]
    assert set(plan) == {"light.sofa", "light.strip", "light.tv"}
    assert plan["light.tv"][0]["name"] == "Warm" and plan["light.tv"][1] == 0.0
    assert plan["light.strip"][0]["name"] == "Red pulse" and plan["light.strip"][1] == 0.5


def test_room_sequence_validation(lib):
    t = topo()
    with pytest.raises(SequenceError, match="not in this room"):
        lib.save("room_sequences", {"name": "X", "area_id": "bedroom", "assignments": {"light:light.tv": lib.ids["Warm"]}}, t)
    with pytest.raises(SequenceError, match="can't play"):
        lib.save("room_sequences", {"name": "X", "area_id": "office", "assignments": {"light:light.desk": lib.ids["Warm"]}}, t)
    with pytest.raises(SequenceError, match="not in this room"):
        lib.save("room_sequences", {"name": "X", "area_id": "office", "assignments": {f"group:{lib.ids['group']}": lib.ids["chase"]}}, t)
    with pytest.raises(SequenceError, match="at least one"):
        lib.save("room_sequences", {"name": "X", "area_id": "office", "assignments": {"light:light.desk": None}}, t)


def test_room_groups_include_floors(lib):
    t = topo()
    groups = lib.room_groups(t)
    assert groups["floor:first"] == {"name": "First", "areas": ["bedroom", "office"], "floor": True}
    assert groups[lib.ids["rg"]]["floor"] is False
    upstairs = lib.save("room_group_sequences", {"name": "Night", "room_group": "floor:first",
                                                 "rooms": {"bedroom": lib.ids["bedroom"], "office": None}}, t)
    assert upstairs["rooms"] == {"bedroom": lib.ids["bedroom"]}
    assert set(lib.resolve(upstairs["id"], t)["plan"]) == {"light.bed"}
    with pytest.raises(SequenceError, match="not part of this group"):
        lib.save("room_group_sequences", {"name": "X", "room_group": "floor:first", "rooms": {"living": lib.ids["living"]}}, t)
    with pytest.raises(SequenceError, match="room's own"):
        lib.save("room_group_sequences", {"name": "X", "room_group": "floor:first", "rooms": {"office": lib.ids["bedroom"]}}, t)
    with pytest.raises(SequenceError, match="room group no longer exists"):
        lib.save("room_group_sequences", {"name": "X", "room_group": "floor:attic", "rooms": {}}, t)


def test_house_room_choice_beats_its_room_group(lib):
    t = topo()
    wing = lib.save("room_group_sequences", {"name": "Wing", "room_group": lib.ids["rg"],
                                             "rooms": {"bedroom": lib.ids["bedroom"], "office": lib.ids["office"]}}, t)
    office_warm = lib.save("light_sequences", {"name": "Desk warm", "steps": [WARM], "lights": ["light.desk"]}, t)
    office_calm = lib.save("room_sequences", {"name": "Office calm", "area_id": "office",
                                              "assignments": {"light:light.desk": office_warm["id"]}}, t)
    house = lib.save("house_sequences", {"name": "Evening", "parts": {
        f"room_group:{lib.ids['rg']}": wing["id"], "room:office": office_calm["id"], "room:living": lib.ids["living"]}}, t)
    resolved = lib.resolve(house["id"], t)
    assert resolved["level"] == "house" and resolved["target"] == "house"
    assert set(resolved["plan"]) == {"light.bed", "light.desk", "light.sofa", "light.strip", "light.tv"}
    assert resolved["plan"]["light.desk"][0]["name"] == "Desk warm"
    with pytest.raises(SequenceError, match="room group's own"):
        lib.save("house_sequences", {"name": "X", "parts": {"room_group:floor:first": wing["id"]}}, t)


def test_popup_lists_only_sequences_covering_the_light(lib):
    t = topo()
    wing = lib.save("room_group_sequences", {"name": "Wing", "room_group": lib.ids["rg"],
                                             "rooms": {"office": lib.ids["office"]}}, t)
    lib.save("house_sequences", {"name": "All", "parts": {"room:living": lib.ids["living"]}}, t)
    bed = {row["level"]: row for row in lib.for_light("light.bed", t)}
    assert [s["name"] for s in bed["light"]["sequences"]] == ["Red pulse", "Warm"]
    assert [s["name"] for s in bed["room"]["sequences"]] == ["Calm"]
    assert "room_group" not in bed  # The wing sequence only plays the office.
    assert "house" not in bed and "group" not in bed
    desk = lib.for_light("light.desk", t)
    assert [(r["level"], r["target"], [s["id"] for s in r["sequences"]]) for r in desk if r["level"] == "room_group"] == [
        ("room_group", lib.ids["rg"], [wing["id"]])]
    tv = {row["level"]: row for row in lib.for_light("light.tv", t)}
    assert tv["group"]["name"] == "Living strip" and tv["house"]["sequences"][0]["name"] == "All"
    assert tv["light"]["name"] == "light.tv" and lib.for_light("light.sofa", t)[0]["name"] == "Sofa"


def test_items_in_use_cannot_be_deleted(lib):
    with pytest.raises(SequenceError, match="Chase"):
        lib.delete("light_sequences", lib.ids["Red pulse"])
    with pytest.raises(SequenceError, match="Party"):
        lib.delete("group_sequences", lib.ids["chase"])
    with pytest.raises(SequenceError, match="Chase"):
        lib.delete("light_groups", lib.ids["group"])
    lib.delete("room_sequences", lib.ids["living"])
    lib.delete("group_sequences", lib.ids["chase"])
    lib.delete("light_groups", lib.ids["group"])
    with pytest.raises(SequenceError):
        lib.delete("light_groups", lib.ids["group"])


def test_targets_for_entities(lib):
    rows = {(level, target): ids for level, target, _name, ids in lib.targets(topo())}
    assert rows[("house", "house")] == []
    assert rows[("group", lib.ids["group"])] == [lib.ids["chase"]]
    assert rows[("room", "living")] == [lib.ids["living"]]
    assert rows[("light", "light.bed")] == [lib.ids["Warm"]]
    assert ("light", "light.desk") not in rows  # Only paired lights get one.
    assert not any(level == "room_group" for level, _ in rows)


def test_stored_data_round_trips(lib):
    copy = model.Library(lib.data)
    assert copy.data == lib.data
    assert model.Library({"light_sequences": {"x": "junk"}, "other": 1}).data["light_sequences"] == {}
