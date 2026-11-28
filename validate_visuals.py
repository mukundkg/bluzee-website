"""Current image/link validation. Browser review is recorded in the release report."""
from pathlib import Path
import runpy
runpy.run_path(str(Path(__file__).with_name('validate_redesign.py')),run_name='__main__')
