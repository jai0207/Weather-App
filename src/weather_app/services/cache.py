"""A small in-memory TTL cache. Single process, no persistence."""

import time
from collections.abc import Callable, Hashable
from typing import Generic, TypeVar

K = TypeVar("K", bound=Hashable)
V = TypeVar("V")


class TTLCache(Generic[K, V]):  # noqa: UP046 - keeps Python 3.11 compatibility
    """Fresh entries live `ttl_seconds`. Expired entries are kept (until pushed
    out by `max_entries`) so callers can serve them stale if the upstream fails.
    """

    def __init__(
        self,
        ttl_seconds: float,
        max_entries: int = 512,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._ttl = ttl_seconds
        self._max = max_entries
        self._clock = clock
        self._items: dict[K, tuple[float, V]] = {}

    def get(self, key: K) -> V | None:
        """Return the value only if it is still fresh."""
        item = self._items.get(key)
        if item is None:
            return None
        stored_at, value = item
        return value if self._clock() - stored_at < self._ttl else None

    def get_stale(self, key: K, max_age: float | None = None) -> V | None:
        """Return the value even if it has expired.

        With `max_age`, values stored longer ago than that are not returned.
        """
        item = self._items.get(key)
        if item is None:
            return None
        stored_at, value = item
        if max_age is not None and self._clock() - stored_at >= max_age:
            return None
        return value

    def set(self, key: K, value: V) -> None:
        self._items.pop(key, None)  # re-inserting moves the key to the newest slot
        self._items[key] = (self._clock(), value)
        while len(self._items) > self._max:
            del self._items[next(iter(self._items))]  # evict the oldest

    def __len__(self) -> int:
        return len(self._items)