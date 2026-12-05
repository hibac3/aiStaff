import uuid


def test_task_create_and_complete(client):
    title = f'tscheck-task-{uuid.uuid4().hex[:8]}'
    created = client.post('/tasks', json={'title': title, 'due_date': '2099-01-02', 'priority': 'High', 'category': 'Testing'})
    assert created.status_code == 200, created.text[:300]
    row = created.json()
    assert row['title'] == title
    updated = client.patch(f"/tasks/{row['id']}", json={'status': 'completed'})
    assert updated.status_code == 200, updated.text[:300]
    assert updated.json()['status'] == 'completed'
    listed = client.get('/tasks')
    assert listed.status_code == 200
    assert any(item['id'] == row['id'] and item['status'] == 'completed' for item in listed.json())

