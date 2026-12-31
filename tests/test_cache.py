from weather_app.services.cache import TTLCache


class FakeClock:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now


def test_fresh_entry_is_returned_until_ttl() -> None:
    clock = FakeClock()
    cache: TTLCache[str, int] = TTLCache(ttl_seconds=600, clock=clock)
    cache.set("a", 1)

    clock.now = 599
    assert cache.get("a") == 1
    clock.now = 600
    assert cache.get("a") is None


def test_expired_entry_is_still_available_as_stale() -> None:
    clock = FakeClock()
    cache: TTLCache[str, int] = TTLCache(ttl_seconds=600, clock=clock)
    cache.set("a", 1)

    clock.now = 5000
    assert cache.get("a") is None
    assert cache.get_stale("a") == 1


def test_stale_respects_max_age() -> None:
    clock = FakeClock()
    cache: TTLCache[str, int] = TTLCache(ttl_seconds=600, clock=clock)
    cache.set("a", 1)

    clock.now = 999
    assert cache.get_stale("a", max_age=1000) == 1
    clock.now = 1000
    assert cache.get_stale("a", max_age=1000) is None


def test_missing_key_returns_none() -> None:
    cache: TTLCache[str, int] = TTLCache(ttl_seconds=600)

    assert cache.get("nope") is None
    assert cache.get_stale("nope") is None


def test_oldest_entry_is_evicted_when_full() -> None:
    cache: TTLCache[str, int] = TTLCache(ttl_seconds=600, max_entries=2)
    cache.set("a", 1)
    cache.set("b", 2)
    cache.set("c", 3)

    assert len(cache) == 2
    assert cache.get_stale("a") is None
    assert cache.get("b") == 2
    assert cache.get("c") == 3


def test_overwriting_refreshes_position_and_value() -> None:
    cache: TTLCache[str, int] = TTLCache(ttl_seconds=600, max_entries=2)
    cache.set("a", 1)
    cache.set("b", 2)
    cache.set("a", 10)  # "a" is now the newest
    cache.set("c", 3)  # evicts "b", not "a"

    assert cache.get("a") == 10
    assert cache.get_stale("b") is None