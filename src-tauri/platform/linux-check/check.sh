#!/bin/bash
# Type-checks the engine for Linux from a Mac: cargo check --target x86_64-unknown-linux-gnu, nothing built to run
# (as windows-check/check.sh does for Windows). A Mac has no GTK, WebKitGTK, PulseAudio or Linux C headers, so for
# checking only:
#   - pkg-config is the stand-in beside this file: every library "exists" at version 99.0, with no flags
#   - C (ring's, and openssl-sys's look at the headers) compiles with Apple clang against the tiny stand-in headers
#     in include/ and Homebrew's OpenSSL headers (brew --prefix openssl@3); nothing is linked
# It needs the Linux crates in cargo's cache already (it runs --offline) and `rustup target add
# x86_64-unknown-linux-gnu`. platform/linux's own tests are type-checked, not run: linux.yml runs them.
#   src-tauri/platform/linux-check/check.sh [extra cargo args]
#   LINUX_CMD=clippy src-tauri/platform/linux-check/check.sh --message-format short   (CI fails on any warning
#                                                                 in src/platform/linux: grep the output for it)
set -e
here="$(cd "$(dirname "$0")" && pwd)"
cd "$here/../.."
rustup target list --installed | grep -q x86_64-unknown-linux-gnu || { echo "rustup target add x86_64-unknown-linux-gnu first" >&2; exit 1; }
ssl="${OPENSSL_PREFIX:-/opt/homebrew/opt/openssl@3}"
[ -f "$ssl/include/openssl/opensslv.h" ] || { echo "no OpenSSL headers at $ssl (set OPENSSL_PREFIX)" >&2; exit 1; }
export CC_x86_64_unknown_linux_gnu=clang AR_x86_64_unknown_linux_gnu=ar CFLAGS_x86_64_unknown_linux_gnu="-I$here/include"
export OPENSSL_INCLUDE_DIR="$ssl/include" OPENSSL_LIB_DIR="$ssl/lib"
export PKG_CONFIG="$here/pkg-config" PKG_CONFIG_ALLOW_CROSS=1
exec cargo "${LINUX_CMD:-check}" --offline --lib --tests --target x86_64-unknown-linux-gnu "$@"
