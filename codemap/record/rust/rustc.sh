#!/bin/sh
# Cargo calls this in place of rustc for the crates of the project itself (RUSTC_WORKSPACE_WRAPPER). They get what the recorder
# needs, over what the project's own settings say. Packages are built the way the project always builds them.
case "$(uname)" in Darwin) set -- "$@" -C split-debuginfo=unpacked;; esac
exec "$@" -C debuginfo=2 -C strip=none -C opt-level=0
