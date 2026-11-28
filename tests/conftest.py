"""Load the model and engine on their own, so these tests run without Home Assistant."""
import importlib
from pathlib import Path
import sys
import types

SOURCE = Path(__file__).resolve().parents[1] / "custom_components" / "light_sequencer"
if "lsq" not in sys.modules:
    package = types.ModuleType("lsq")
    package.__path__ = [str(SOURCE)]  # A bare package: __init__.py (which needs HA) isn't run.
    sys.modules["lsq"] = package
model = importlib.import_module("lsq.model")
engine = importlib.import_module("lsq.engine")
