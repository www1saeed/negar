import hashlib
import unittest

from pathlib import Path
from tempfile import TemporaryDirectory

from bench.holdout import frozen_manifest, write_selection


class ReleaseSelectionTest(unittest.TestCase):
    def test_checks_both_hashes_before_writing_any_files(self):
        inputs = b'{"H0001": "test"}'
        sealed = 'id\tset\treference\r\nH0001\texternal\tتست\r\n'.encode('utf8')
        lock = {'inputs': hashlib.sha256(inputs).hexdigest(),
                'sealed': hashlib.sha256(sealed).hexdigest()}
        with TemporaryDirectory() as folder:
            output = Path(folder) / 'sample'
            for x, y in [('other', 'تست'), ('test', 'دیگر')]:
                with self.assertRaisesRegex(ValueError, 'selection mismatch'):
                    write_selection(output, [('H0001', x, y)], lock)
                self.assertFalse(output.exists())
            write_selection(output, [('H0001', 'test', 'تست')], lock)
            self.assertEqual((output / 'inputs.json').read_bytes(), inputs)
            self.assertEqual((output / 'sealed.tsv').read_bytes(), sealed)

    def test_existing_reference_file_prevents_partial_output(self):
        with TemporaryDirectory() as folder:
            output = Path(folder)
            (output / 'sealed.tsv').touch()
            with self.assertRaises(FileExistsError):
                write_selection(output, [('H0001', 'test', 'تست')])
            self.assertFalse((output / 'inputs.json').exists())


class PredictionLockTest(unittest.TestCase):
    def test_only_original_manifest_and_commit_are_accepted(self):
        data = b'{"commit":"original","predictions":{"candidate":"first"}}'
        lock = {'commit': 'original', 'manifest': hashlib.sha256(data).hexdigest()}
        self.assertEqual(frozen_manifest(data, lock)['commit'], 'original')
        with self.assertRaisesRegex(ValueError, 'manifest mismatch'):
            frozen_manifest(data.replace(b'first', b'later'), lock)
        with self.assertRaisesRegex(ValueError, 'frozen candidate'):
            frozen_manifest(data, dict(lock, commit='other'))
