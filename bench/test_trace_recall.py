import unittest

from bench.trace_recall import align, compare, words


def segment(src, text):
    return {"src": src, "final": text, "candidates": [{"fa": text}]}


class TraceRecallTest(unittest.TestCase):
    def setUp(self):
        self.before = [
            segment("ketab", "کتاب"), segment("khane", "خانه"),
            segment("baz", "باز"), segment("bude ast", "بوده‌است"),
        ]
        self.gold = "کتابخانه باز بوده است"

    def test_equal_counts_can_hide_opposite_boundary_errors(self):
        targets = align(self.before, words(self.gold))
        self.assertEqual(targets, ("کتاب", "خانه", "باز", "بودهاست"))
        self.assertEqual("".join(targets), "".join(words(self.gold)))

    def test_freeze_boundaries_and_keep_real_loss(self):
        after = [segment("ketab", "کتب"), *self.before[1:]]
        result = compare({"q": [[self.gold]]}, {"q": self.before}, {"q": after})
        self.assertEqual(result["corrected"], 4)
        self.assertEqual(result["before"]["recalled"], 4)
        self.assertEqual(result["after"]["recalled"], 3)
        self.assertEqual(result["losses"], 1)

    def test_reference_disagreement_follows_realigned_positions(self):
        refs = [self.gold, self.gold.replace("باز", "بسته")]
        traces = {"q": self.before}
        result = compare({"q": [refs]}, traces, traces)
        self.assertEqual(result["positions"], 3)
        self.assertEqual(result["before"]["recalled"], 3)

    def test_does_not_replace_a_wrong_word_with_the_prediction(self):
        refs = [self.gold.replace("باز", "بسته")]
        traces = {"q": self.before}
        result = compare({"q": [refs]}, traces, traces)
        self.assertEqual(result["before"]["recalled"], 3)
        self.assertEqual(result["before"]["selected"], 3)

    def test_rejects_changed_source(self):
        with self.assertRaises(ValueError):
            compare({"q": [[self.gold]]}, {"q": self.before}, {"q": self.before[1:]})
