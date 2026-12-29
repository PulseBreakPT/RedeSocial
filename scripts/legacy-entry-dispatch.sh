# Source only the reviewed, root-owned installed copy. Fixed executable paths;
# no configuration value selects the verifier or disables a gate.
lusorae_entry_phase() {
  /opt/node/bin/node /usr/local/lib/lusorae-entry-guard/legacy-entry-check.mjs --phase
}
lusorae_open_entry_check() {
  /opt/node/bin/node /usr/local/lib/lusorae-entry-guard/legacy-entry-check.mjs --check-open
}
lusorae_entry_dispatch() {
  local phase
  phase=$(lusorae_entry_phase) || return 1
  case "$phase" in
    private-beta) "$@" ;;
    open-review-prefix) lusorae_open_entry_check ;;
    *) return 1 ;;
  esac
}
