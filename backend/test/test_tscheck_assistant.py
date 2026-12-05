import uuid
import pytest


def test_assistant_actions_and_empty_validation(client):
    suffix = uuid.uuid4().hex[:8]
    cases = [
        (f'create a task tscheck-assistant-{suffix} tomorrow', 'create_task'),
        ('schedule an internal meeting for Friday at 10 AM', 'schedule_event'),
        ('show my pending tasks', 'list_pending_tasks'),
        ('summarize my unread emails', 'summarize_unread_emails'),
        (f'create a follow-up for tscheck-person-{suffix}', 'create_followup'),
    ]
    for message, expected_intent in cases:
        response = client.post('/assistant/chat', json={'message': message})
        assert response.status_code == 200, response.text[:300]
        payload = response.json()
        assert payload['intent'] == expected_intent
        assert payload['execution'] is not None
    invalid = client.post('/assistant/chat', json={'message': '   '})
    assert invalid.status_code == 422, invalid.text[:300]