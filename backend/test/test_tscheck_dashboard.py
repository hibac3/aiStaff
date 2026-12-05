import uuid


def test_dashboard_seeded_workspace(client):
    response = client.get('/dashboard')
    assert response.status_code == 200, response.text[:300]
    data = response.json()
    assert data['today']
    assert data['counts']['tasks_today'] >= 1
    assert data['counts']['upcoming_events'] >= 1
    assert data['counts']['pending_followups'] >= 1
    assert data['counts']['unread_emails'] >= 1
    assert len(data['recent_activities']) >= 1
