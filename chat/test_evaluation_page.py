import json

from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from django.utils.html import escape


class EvaluationPageTests(TestCase):
    def test_requires_staff_login(self):
        url = reverse("chat:admin_evaluation")
        login = reverse("admin:login") + "?next=" + url
        self.assertRedirects(self.client.get(url), login, fetch_redirect_response=False)
        self.client.force_login(get_user_model().objects.create_user(username="reader"))
        self.assertRedirects(self.client.get(url), login, fetch_redirect_response=False)

    def test_staff_can_review_saved_results(self):
        self.client.force_login(get_user_model().objects.create_user(username="reviewer", is_staff=True))
        response = self.client.get(reverse("chat:admin_evaluation"))
        report = json.loads((settings.BASE_DIR / "data/evaluation/report.json").read_text())
        self.assertTrue(report["results"])
        for row in report["results"]:
            self.assertContains(response, escape(row["question"]))
            for line in (row.get("answer") or row["error"]).splitlines():
                if line:
                    self.assertContains(response, escape(line))
            for fact in row["expected_facts"]:
                self.assertContains(response, escape(fact["fact"]))
            for source in row["sources"] + row["reference_sources"]:
                self.assertContains(response, escape(source["url"]))
        self.assertContains(response, "Run completed")
        self.assertContains(response, "Manual review")
