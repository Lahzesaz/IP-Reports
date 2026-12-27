Keep code simple and readable. Use English identifiers, filenames and comments.
Support Persian (RTL) and English (LTR) in the interface and reports.
Keep IP addresses left-to-right. Keep user reports local and out of version control.
Focus on general IP and network analysis.

Keep index.html as the local entry point. Follow docs/structure.md for file placement.
Keep docs/product-map.md in sync with feature status and paths.
Run node tests/structure.cjs after changes to paths or labels.

Keep desktop code in Python 3.11+ with type hints, English docstrings and standard library dependencies where practical. Run `.venv\Scripts\python.exe -m unittest discover -s tests` for changes to the local engine.
