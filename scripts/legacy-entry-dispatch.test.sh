#!/usr/bin/env bash
# No network, root, real ops paths or secrets. Callbacks are synthetic.
set -euo pipefail
source "$(dirname "$0")/legacy-entry-dispatch.sh"
trace=''
lusorae_entry_phase(){ [[ $read_ok = yes ]] || return 1; printf '%s' "$fixture_phase"; }
lusorae_open_entry_check(){ trace+='O'; [[ $open_ok = yes ]]; }
old_health_gate(){ trace+='H'; [[ $private_ok = yes ]]; }
old_predeploy_gate(){ trace+='P'; [[ $private_ok = yes ]]; }
old_demo_final_gate(){ trace+='D'; [[ $private_ok = yes ]]; }
local_backend(){ trace+='L'; [[ $local_ok = yes ]]; }
other_checks(){ trace+='M'; [[ $other_ok = yes ]]; }
# Cases model only the three replacements; non-gate and local checks retained.
health(){ local_backend || return 1; lusorae_entry_dispatch old_health_gate || return 1; other_checks; }
predeploy(){ lusorae_entry_dispatch old_predeploy_gate || return 1; other_checks; }
postdeploy(){ local_backend || return 1; other_checks || return 1; lusorae_entry_dispatch old_demo_final_gate; }
read_ok=yes;fixture_phase=private-beta;private_ok=yes;open_ok=no;local_ok=yes;other_ok=yes
health;predeploy;postdeploy;[[ $trace = LHMPMLMD ]]
trace='';fixture_phase=open-review-prefix;open_ok=yes;private_ok=no
health;predeploy;postdeploy;[[ $trace = LOMOMLMO ]]
trace='';open_ok=no;if health; then exit 1; fi;[[ $trace = LO ]]
trace='';if predeploy; then exit 1; fi;[[ $trace = O ]]
trace='';if postdeploy; then exit 1; fi;[[ $trace = LMO ]]
trace='';open_ok=yes;local_ok=no;if health; then exit 1; fi;[[ $trace = L ]]
trace='';if postdeploy; then exit 1; fi;[[ $trace = L ]]
trace='';local_ok=yes;other_ok=no;if postdeploy; then exit 1; fi;[[ $trace = LM ]]
trace='';other_ok=yes;fixture_phase=unknown;if predeploy; then exit 1; fi;[[ -z $trace ]]
trace='';fixture_phase=private-beta;read_ok=no;if predeploy; then exit 1; fi;[[ -z $trace ]]
trace='';read_ok=yes;private_ok=no;if predeploy; then exit 1; fi;[[ $trace = P ]]
printf '%s\n' '11 synthetic dispatch cases: three legacy positions, distinct open phase, fail-closed and unchanged local/non-gate checks.'
