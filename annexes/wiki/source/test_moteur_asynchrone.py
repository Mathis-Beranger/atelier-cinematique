import unittest
from pilote import PageDuGlossaire


class MoteurAsynchrone(PageDuGlossaire, unittest.TestCase):
    PAGE = 'moteur-asynchrone'
