#!/bin/bash
# Double-click to open the At-Etudes Sitebuilder, the atetudes.com editor.
# Close this Terminal window to stop it.
cd "$(dirname "$0")" || exit 1
python3 _editor/editor.py
