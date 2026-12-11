"""Refresh the data used by the static dashboard."""
from pathlib import Path
import runpy

if __name__ == '__main__':
    runpy.run_path(str(Path(__file__).with_name('build_data.py')), run_name='__main__')
