from fastapi.testclient import TestClient


def test_health_returns_ok(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "sorami"}


def test_api_title_is_sorami(client: TestClient) -> None:
    assert client.get("/openapi.json").json()["info"]["title"] == "Sorami API"