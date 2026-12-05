def test_email_list_and_mark_read(client):
    listed = client.get('/emails')
    assert listed.status_code == 200, listed.text[:300]
    emails = listed.json()
    assert len(emails) >= 1
    unread = next((item for item in emails if not item['is_read']), None)
    assert unread is not None
    updated = client.patch(f"/emails/{unread['id']}", json={})
    assert updated.status_code == 200, updated.text[:300]
    assert updated.json()['is_read'] is True

