import uuid


def test_calendar_and_followup_create_complete(client):
    suffix = uuid.uuid4().hex[:8]
    event = client.post('/calendar', json={'title': f'tscheck-event-{suffix}', 'date': '2099-02-03', 'start_time': '10:00', 'end_time': '11:00', 'location': 'Internal workspace'})
    assert event.status_code == 200, event.text[:300]
    assert event.json()['title'].startswith('tscheck-event-')
    followup = client.post('/follow-ups', json={'person': f'tscheck-person-{suffix}', 'subject': 'Confirm next steps', 'due_date': '2099-02-04'})
    assert followup.status_code == 200, followup.text[:300]
    followup_id = followup.json()['id']
    completed = client.patch(f'/follow-ups/{followup_id}', json={})
    assert completed.status_code == 200, completed.text[:300]
    assert completed.json()['status'] == 'completed'