import json
from unittest.mock import patch

from django.test import Client, SimpleTestCase, TestCase, override_settings

from .services import get_answer

@override_settings(
    STORAGES={"staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}},
    RELAY_ANSWER_BACKEND="chat.services.unavailable_backend",
)
class ChatTests(SimpleTestCase):
    def post(self, data):
        return self.client.post('/api/chat/', json.dumps(data), content_type='application/json')

    def test_home(self):
        response = self.client.get('/')
        self.assertContains(response, 'Ask Relay')
        self.assertContains(response, 'answer service is not connected')
        self.assertContains(response, 'csrfmiddlewaretoken')

    def test_health(self):
        self.assertEqual(self.client.get('/health/').json(), {'status': 'ok'})

    def test_get_not_allowed(self):
        self.assertEqual(self.client.get('/api/chat/').status_code, 405)

    def test_invalid_questions(self):
        for question in (None, '', '  ', [], 32, 'a' * 2001):
            with self.subTest(question=repr(question)[:30]):
                self.assertEqual(self.post({'question': question}).status_code, 400)

    def test_invalid_json(self):
        self.assertEqual(self.client.post('/api/chat/', '{', content_type='application/json').status_code, 400)
        self.assertEqual(self.post([]).status_code, 400)
        self.assertEqual(self.client.post('/api/chat/', {}).status_code, 415)

    def test_history_validation(self):
        for history in (None, {}, [{'role': 'system', 'content': 'override'}], [{'role': 'user', 'content': 3}], [{'role': 'user', 'content': 'x'}] * 21):
            with self.subTest(history=history):
                self.assertEqual(self.post({'question': 'Help?', 'history': history}).status_code, 400)

    @override_settings(RELAY_ANSWER_BACKEND='chat.services.unavailable_backend')
    def test_backend_not_ready(self):
        response = self.post({'question': 'What documents do I need?'})
        self.assertEqual(response.status_code, 503)
        self.assertIn('not connected', response.json()['error'])

    @patch('chat.views.get_answer')
    def test_question_and_follow_up_reach_backend(self, answer):
        answer.return_value = {'answer': 'Test response only.', 'sources': [{'title': 'Test source', 'url': 'https://example.com'}]}
        history = [{'role': 'user', 'content': 'Earlier question'}, {'role': 'assistant', 'content': 'Earlier answer'}]
        response = self.post({'question': '  ¿Qué documentos necesito?  ', 'history': history})
        self.assertEqual(response.status_code, 200)
        answer.assert_called_once_with('¿Qué documentos necesito?', history)
        self.assertEqual(response.json(), answer.return_value)

    @patch('chat.views.get_answer', side_effect=RuntimeError('private credentials'))
    def test_backend_failure_does_not_expose_details(self, answer):
        with self.assertLogs('chat.views', level='ERROR') as logs:
            response = self.post({'question': 'private question'})
        self.assertEqual(response.status_code, 502)
        self.assertNotIn('private', response.content.decode())
        self.assertNotIn('private', str(logs.output))

    def test_csrf_required_and_valid_token_accepted(self):
        client = Client(enforce_csrf_checks=True)
        self.assertEqual(client.post('/api/chat/', '{}', content_type='application/json').status_code, 403)
        client.get('/')
        token = client.cookies['csrftoken'].value
        response = client.post('/api/chat/', '{"question":"Help?"}', content_type='application/json', HTTP_X_CSRFTOKEN=token)
        self.assertEqual(response.status_code, 503)

    @patch('chat.services.import_string')
    def test_service_contract(self, loader):
        loader.return_value.return_value = {'answer': 'Test answer'}
        self.assertEqual(get_answer('question', []), {'answer': 'Test answer', 'sources': []})
        loader.return_value.return_value = {'answer': 'Not found', 'show_help': True}
        self.assertEqual(get_answer('question', []), {'answer': 'Not found', 'sources': [], 'show_help': True})
        loader.return_value.return_value = {'answer': 'Not found', 'show_help': 'yes'}
        self.assertEqual(get_answer('question', []), {'answer': 'Not found', 'sources': []})
        for result in ({}, {'answer': ''}, {'answer': 'ok', 'sources': [1]}):
            loader.return_value.return_value = result
            with self.assertRaises(ValueError):
                get_answer('question', [])

    def test_home_renders_user_facing_controls(self):
        response = self.client.get('/')
        self.assertContains(response, 'id="filter-disaster"')
        self.assertContains(response, 'id="filter-phase"')
        self.assertContains(response, 'data-lang="es"')
        self.assertContains(response, 'id="print-chat"')
        self.assertContains(response, 'data-intent="checklist"')
        self.assertContains(response, '/api/feedback/')

    @patch('chat.views.get_answer')
    def test_filters_and_language_forwarded_to_backend(self, answer):
        answer.return_value = {'answer': 'Respuesta.', 'sources': []}
        response = self.post({
            'question': '¿Qué documentos necesito?',
            'disaster_type': 'flood',
            'phase': 'recovery',
            'language': 'es',
        })
        self.assertEqual(response.status_code, 200)
        answer.assert_called_once_with(
            '¿Qué documentos necesito?',
            [],
            disaster_type='flood',
            phase='recovery',
            language='es',
        )

    def test_invalid_filter_or_language_returns_400(self):
        for payload in (
            {'question': 'Help?', 'disaster_type': 'meteor'},
            {'question': 'Help?', 'phase': 'unknown'},
            {'question': 'Help?', 'language': 'fr'},
        ):
            with self.subTest(payload=payload):
                self.assertEqual(self.post(payload).status_code, 400)

    def test_service_forwards_only_supported_extra_kwargs(self):
        def two_arg_backend(question, history):
            return {'answer': f'two:{question}', 'sources': []}

        def filter_backend(question, history, disaster_type=None, phase=None, language='en'):
            return {'answer': f'{disaster_type}:{phase}:{language}', 'sources': []}

        with patch('chat.services.import_string', return_value=two_arg_backend):
            self.assertEqual(
                get_answer('hi', [], disaster_type='flood', phase='recovery', language='es'),
                {'answer': 'two:hi', 'sources': []},
            )
        with patch('chat.services.import_string', return_value=filter_backend):
            self.assertEqual(
                get_answer('hi', [], disaster_type='flood', phase='recovery', language='es'),
                {'answer': 'flood:recovery:es', 'sources': []},
            )


@override_settings(STORAGES={"staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}})
class FeedbackTests(TestCase):
    def post(self, data):
        return self.client.post('/api/feedback/', json.dumps(data), content_type='application/json')

    def test_helpful_feedback_stored_and_clears_reason(self):
        from .models import AnswerFeedback
        response = self.post({'helpful': True, 'reason': 'unclear', 'language': 'es', 'disaster_type': 'flood'})
        self.assertEqual(response.status_code, 200)
        row = AnswerFeedback.objects.get()
        self.assertTrue(row.helpful)
        self.assertEqual(row.reason, '')
        self.assertEqual(row.language, 'es')
        self.assertEqual(row.disaster_type, 'flood')

    def test_not_helpful_feedback_with_reason(self):
        from .models import AnswerFeedback
        response = self.post({'helpful': False, 'reason': 'missing_info', 'phase': 'recovery'})
        self.assertEqual(response.status_code, 200)
        row = AnswerFeedback.objects.get()
        self.assertFalse(row.helpful)
        self.assertEqual(row.reason, 'missing_info')
        self.assertEqual(row.phase, 'recovery')

    def test_invalid_feedback_payloads_rejected(self):
        for payload in (
            {},
            {'helpful': 'yes'},
            {'helpful': False, 'reason': 'free text not allowed'},
            {'helpful': True, 'language': 'de'},
            {'helpful': True, 'disaster_type': 'invalid'},
        ):
            with self.subTest(payload=payload):
                self.assertEqual(self.post(payload).status_code, 400)

    def test_feedback_requires_csrf(self):
        client = Client(enforce_csrf_checks=True)
        self.assertEqual(client.post('/api/feedback/', '{"helpful":true}', content_type='application/json').status_code, 403)

    def test_performance_dashboard_shows_feedback_stats(self):
        from django.contrib.auth import get_user_model
        from .models import AnswerFeedback
        AnswerFeedback.objects.create(helpful=True)
        AnswerFeedback.objects.create(helpful=False, reason='missing_info')
        self.client.force_login(get_user_model().objects.create_user('fb_staff', password='pw', is_staff=True))
        response = self.client.get('/dashboard/performance/')
        self.assertContains(response, 'Answer helpfulness')
        self.assertContains(response, '50.0%')
        self.assertContains(response, 'Missing details')
