.PHONY: run test lint check

run:
	PORT=8040 bash start.sh

lint:
	python3 -m py_compile main.py engine.py

test:
	PYTHONPATH=. .venv/bin/pytest -v

check: lint test
