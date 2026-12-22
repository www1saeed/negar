import hashlib
import unittest

from bench.holdout import frozen_manifest


class PredictionLockTest(unittest.TestCase):
    def test_only_original_manifest_and_commit_are_accepted(self):
        data = b'{"commit":"original","predictions":{"candidate":"first"}}'
        lock = {'commit': 'original', 'manifest': hashlib.sha256(data).hexdigest()}
        self.assertEqual(frozen_manifest(data, lock)['commit'], 'original')
        with self.assertRaisesRegex(ValueError, 'manifest mismatch'):
            frozen_manifest(data.replace(b'first', b'later'), lock)
        with self.assertRaisesRegex(ValueError, 'frozen candidate'):
            frozen_manifest(data, dict(lock, commit='other'))
