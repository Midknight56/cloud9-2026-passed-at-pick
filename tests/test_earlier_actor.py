import unittest

from analysis.audit import classify


class EarlierActor(unittest.TestCase):
    def test_roles_are_relative_and_do_not_expose_identifiers(self):
        game = {"teams": {"A": {}, "B": {}}, "prior": {"X": [1, "B"]}}
        self.assertEqual(classify(game, "A", "X"), ("prior", "Game 1 · Rival"))
        self.assertEqual(classify(game, "B", "X"), ("prior", "Game 1 · Own team"))
        game["prior"]["X"] = [1, "unverified"]
        self.assertEqual(classify(game, "A", "X"), ("prior", "Game 1"))
