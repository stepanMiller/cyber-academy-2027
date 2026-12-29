"""Build only the public workshop resources. No local databases or reports."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
ENTRIES = ('README.md', 'compose.example.yaml', 'core.py', 'experiments.py',
           'interface.html', 'interface_check.py', 'search.sql', 'test_core.py', 'tutor.py')
target = ROOT / 'docs' / 'core-lab.zip'
with ZipFile(target, 'w') as out:
    for entry in ENTRIES:
        path = ROOT / 'core-lab' / entry
        if path.is_symlink() or not path.is_file():
            raise ValueError(entry)
        meta = ZipInfo('core-lab/' + entry, (2026,12,28,0,0,0))
        meta.create_system = 3
        meta.external_attr = 0o100644 << 16
        out.writestr(meta, path.read_text(encoding='utf-8').encode('utf-8'), ZIP_DEFLATED, 9)
with ZipFile(target) as check:
    assert check.testzip() is None
    assert len(check.namelist()) == len(ENTRIES)
print(target.name, target.stat().st_size, 'bytes')
