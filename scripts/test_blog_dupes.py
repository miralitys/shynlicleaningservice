import unittest

from blog_dupes import article_text, near_duplicates


class NearDuplicateTest(unittest.TestCase):
    shared = "compare the work described here with this option"

    def test_catches_matching_words_across_inline_tags_and_different_copy(self):
        variants = [
            "Compare the work described here with <a href='/services/deep-cleaning'>this option</a> for shelves.",
            "Start indoors; compare the work described here with this option for a rug.",
            "Compare, the work described here with this option if the sink needs attention.",
            "Compare the work <strong>described here</strong> with this option when the room is empty.",
            "Consider the quote and COMPARE THE WORK DESCRIBED HERE WITH THIS OPTION before scheduling.",
        ]
        bodies = (article_text(f'<article class="shynli-blog-article__content"><p>{variant}</p></article>')
                  for variant in variants)
        self.assertIn((5, self.shared), near_duplicates(bodies))

    def test_five_separate_articles_are_required(self):
        self.assertEqual(near_duplicates([self.shared + "\n" + self.shared] * 4), [])

    def test_catches_repeated_clause_after_different_anchor_labels(self):
        labels = ("the guide", "cleaning options", "deep cleaning", "a visit", "the list")
        clause = "and confirm what is included rather than assuming"
        bodies = (
            article_text(f'<article class="shynli-blog-article__content"><p>Read <a href="/service">{label}</a> {clause}.</p></article>')
            for label in labels
        )
        self.assertEqual(near_duplicates(bodies), [(5, clause)])

    def test_match_does_not_cross_blocks_or_use_excluded_content(self):
        markup = f'''<article class="shynli-blog-article__content">
        <p>Compare the work described</p><p>here with this option</p>
        <aside class="shynli-blog-featured"><p>{self.shared}</p></aside>
        </article>'''
        self.assertEqual(near_duplicates([article_text(markup)] * 5), [])

    def test_safety_notes_are_reported_not_exempted(self):
        sequence = "never mix cleaners or disinfectants especially with bleach"
        self.assertEqual(near_duplicates(["Never mix cleaners or disinfectants, especially with bleach."] * 5),
                         [(5, sequence)])


if __name__ == "__main__":
    unittest.main()
