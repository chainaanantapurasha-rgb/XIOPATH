"""
Shared pytest fixtures for the Antigravity test suite.
Provides isolated database, memory manager, and secret manager instances
that use temporary directories and are cleaned up after each test.
"""
import os
import shutil
import tempfile
import pytest
from pathlib import Path


@pytest.fixture
def tmp_data_dir(tmp_path):
    """Provides a temporary data directory for test isolation."""
    data_dir = tmp_path / "data"
    data_dir.mkdir()
    return data_dir


@pytest.fixture
def db(tmp_data_dir):
    """Provides an isolated DatabaseManager instance."""
    from core.database import DatabaseManager
    return DatabaseManager(tmp_data_dir / "test_memory.db")


@pytest.fixture
def memory_mgr(tmp_data_dir):
    """Provides an isolated MemoryManager with no sync worker."""
    from core.memory_manager import MemoryManager
    mgr = MemoryManager(
        session_id="test_client",
        memory_dir=str(tmp_data_dir),
        start_sync=False
    )
    return mgr


@pytest.fixture
def secret_mgr(tmp_data_dir):
    """Provides an isolated SecretManager with its own vault key."""
    from core.secret_manager import SecretManager
    return SecretManager(
        secrets_file=str(tmp_data_dir / "test_secrets.json"),
        key_file=str(tmp_data_dir / ".vault_key")
    )


@pytest.fixture
def api_mgr(tmp_data_dir):
    """Provides an isolated ApiManager with its own vault key."""
    from core.api_manager import ApiManager
    return ApiManager(
        keys_file=str(tmp_data_dir / "test_api_keys.json"),
        key_file=str(tmp_data_dir / ".vault_key")
    )


# Default context for browser fingerprinting
DESKTOP_CTX = {
    "device_type": "desktop",
    "os_name": "macintel",
    "browser": "chromium",
    "viewport": "1280x800"
}

MOBILE_CTX = {
    "device_type": "mobile",
    "os_name": "ios",
    "browser": "safari",
    "viewport": "390x844"
}
