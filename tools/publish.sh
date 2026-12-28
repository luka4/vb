#!/usr/bin/env bash
# Викладає public/ у гілку gh-pages одним комітом без історії.
set -euo pipefail
cd "$(dirname "$0")/.."
git_dir=$(git rev-parse --absolute-git-dir)
touch public/.nojekyll
export GIT_INDEX_FILE="$git_dir/index-pages"
# --force: плитки є в .gitignore
git --git-dir="$git_dir" --work-tree=public add --all --force .
tree=$(git write-tree)
commit=$(git commit-tree "$tree" -m "Публікація сайту")
git push --force origin "$commit:refs/heads/gh-pages"
