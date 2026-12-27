# Tests cannot solve a CAPTCHA, so it is switched off for them
import main
from captcha import human

main.app.dependency_overrides[human] = lambda: None


import pytest
import limit


@pytest.fixture(autouse=True)
def fresh_limits():
    limit.clear()
