#!/usr/bin/env bash
# Undo everything the labs created: the opposite of setup.sh.
# Run it at the end of any lab. The next lab's ../lab-env/reset.sh builds it all again.
#
# Removes:
#   - the four lab servers, their volumes, the "ansible-lab" network and the ansible-lab-node image
#   - Lab 12's servers and "tf-ansible" network, if they are still there
#   - the files the labs create on your machine (all gitignored): lab SSH key, Ansible cache,
#     Galaxy collections, vault files, generated keys, Terraform state, the generated inventory
#
# Keeps:
#   - the lab files themselves (your edits to tracked files are listed, never reverted)
#   - Docker's build cache, shared with every other project on this machine
set -euo pipefail
cd "$(dirname "$0")/.."            # repository root

echo "== Lab 12: Terraform servers"
tf=12-terraform-and-ansible/terraform
if [ -f "$tf/terraform.tfstate" ] && command -v terraform >/dev/null; then
  (cd "$tf" && terraform destroy -auto-approve -input=false >/dev/null) && echo "destroyed"
fi
# fallback when Terraform is missing or its state is gone
tf_ids=$(docker ps -aq --filter name='^tf-')
[ -z "$tf_ids" ] || docker rm -f $tf_ids >/dev/null
docker network rm tf-ansible >/dev/null 2>&1 || true

echo "== The four lab servers, their volumes, network and image"
docker compose -f lab-env/compose.yaml down --volumes --remove-orphans --rmi local

echo "== Files the labs created on this machine"
rm -rf \
  lab-env/ssh \
  .ansible ./*/.ansible \
  ./*.retry ./*/*.retry \
  06-roles-collections/collections \
  .vault-pass* ./*/.vault-pass* \
  08-vault-secrets/group_vars/all/vault.yml \
  08-vault-secrets/host_vars \
  10-testing-linting/broken/tidy.yml \
  11-security-hardening/.keys \
  "$tf/.terraform" "$tf"/terraform.tfstate* "$tf"/*.auto.tfvars \
  12-terraform-and-ansible/inventory/hosts.ini

echo "== Check"
left=$(docker ps -aq --filter label=lab.role; docker ps -aq --filter name='^tf-'; docker image ls -q ansible-lab-node)
if [ -n "$left" ]; then echo "Something is still there:"; docker ps -a --filter label=lab.role; exit 1; fi
echo "No lab servers, networks or images left."

if command -v git >/dev/null && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  changed=$(git status --porcelain --untracked-files=no)
  if [ -n "$changed" ]; then
    echo
    echo "You changed these lab files (kept). To undo: git restore <file>"
    echo "$changed"
  fi
fi
