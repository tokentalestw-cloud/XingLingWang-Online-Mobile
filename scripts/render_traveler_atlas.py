"""Legacy build entry point: package the current illustrated Traveler asset."""
from pathlib import Path
import runpy
runpy.run_path(str(Path(__file__).with_name("package_traveler_illustration.py")),run_name="__main__")
