# 🛠️ Ansible Lab Notes

Hands-on Ansible labs that run **entirely on your laptop**:     
no cloud account, no virtual machines.     
Four Ubuntu servers run as Docker containers with systemd and SSH, so Ansible manages them exactly like real ones:     
over SSH, with `sudo`, `apt` and `systemctl`. 

Along the way you deploy the same Node.js + MongoDB app used in my Docker and Terraform lab notes, this time the "classic" way:     
packages, config files, service accounts and systemd units.

Notes from my own learning path. Not perfect, but hopefully useful. Issues and PRs welcome!

## The labs

| # | Lab | What you learn |
|---|-----|----------------|
| 1 | [`01-inventory-adhoc`](01-inventory-adhoc/) | `ansible.cfg`, inventory groups and patterns, ad-hoc commands, `become`, idempotence, check mode |
| 2 | [`02-first-playbook`](02-first-playbook/) | Plays and tasks, the recap, tags, `--limit`, `--start-at-task`, a failing host |
| 3 | [`03-variables-facts`](03-variables-facts/) | `group_vars` / `host_vars`, precedence, facts, `register`, `set_fact`, `hostvars`, custom facts |
| 4 | [`04-templates-handlers`](04-templates-handlers/) | Jinja2 templates, `validate`, handlers and `flush_handlers`: an nginx load balancer |
| 5 | [`05-conditionals-loops`](05-conditionals-loops/) | `when`, loops, `until` / retries, `failed_when`, `block` / `rescue` / `always`, `assert` |
| 6 | [`06-roles-collections`](06-roles-collections/) | Role layout, defaults, dependencies, Galaxy collections with pinned versions |
| 7 | [`07-app-deployment`](07-app-deployment/) | The app on three tiers, vendor apt repos, checksums, rolling updates with `serial` and `delegate_to` |
| 8 | [`08-vault-secrets`](08-vault-secrets/) | Ansible Vault, `encrypt_string`, vault IDs, `no_log`, output masking and its limits |
| 9 | [`09-dynamic-inventory`](09-dynamic-inventory/) | Inventory plugins, `filters` / `keyed_groups` / `compose`, servers joining by themselves |
| 10 | [`10-testing-linting`](10-testing-linting/) | `--syntax-check`, `ansible-lint` and `--fix`, smoke tests, an idempotence check, a CI script |
| 11 | [`11-security-hardening`](11-security-hardening/) | Users and exclusive keys, sudoers and sshd with `validate`, drift audits, avoiding a lockout |
| 12 | [`12-terraform-and-ansible`](12-terraform-and-ansible/) | Terraform creates, Ansible configures: inventory hand-off, scaling, replacing, the cloud version |

Suggested order: follow the numbers.     
Every lab describes its starting state and most start from fresh servers (`./lab-env/reset.sh`), so you can also jump to a single topic.

Test yourself afterwards with the [interactive quiz](quiz/): open
`quiz/index.html` in a browser.

## The lab servers

```text
              your machine
   ┌───────────────────────────────┐
   │  ansible / ansible-playbook   │
   └──┬──────────┬────────┬──────┬─┘
  :2201 (+:8080) :2202    :2203  :2204  SSH as "ansible", key in lab-env/ssh/
    ┌─┴─┐     ┌──┴─┐   ┌──┴─┐  ┌─┴─┐
    │lb1│     │app1│   │app2│  │db1│    Ubuntu 24.04 + systemd
    └───┘     └────┘   └────┘  └───┘
   docker network "ansible-lab": they reach each other by name
```

Start them once:

    ./lab-env/setup.sh        # creates the SSH key, builds the image, starts the servers

Reset them to a clean state (most labs start this way):

    ./lab-env/reset.sh

Remove them when you are done:

    docker compose -f lab-env/compose.yaml down --volumes

The containers run **privileged** (systemd needs it) and accept the lab key only.     
They are for learning on your own machine: never expose them.

## Prerequisites

- [Ansible](https://docs.ansible.com/ansible/latest/installation_guide/) with
  ansible-core 2.18 or later. The full `ansible` package includes the collections
  the labs use (`community.general`, `community.docker`, `ansible.posix`,
  `community.crypto`, `amazon.aws`)
- [Docker](https://docs.docker.com/get-docker/) (running)
- [`ansible-lint`](https://ansible.readthedocs.io/projects/lint/), lab 10 only: `pipx install ansible-lint`
- [Terraform](https://developer.hashicorp.com/terraform/install) 1.11 or later, lab 12 only
- A shell that supports the commands in the lab (macOS/Linux, or WSL on Windows)

On macOS:

    brew install ansible pipx

Quick check:

```bash
ansible --version
ansible-galaxy collection list community.general
docker version
```

The servers download packages from the Ubuntu mirrors (and, in lab 7, from MongoDB and nodejs.org), so you need internet access.

## Before you start

- **Run each lab from its own directory.** Each has its own `ansible.cfg` and
  inventory. Ansible reads `ansible.cfg` from the current folder.
- **Read the recap.** `ok`, `changed`, `failed`, `skipped`: the labs teach you to
  predict it before every run, and to expect `changed=0` on the second one.
- **Never commit secrets.** The repo's [`.gitignore`](.gitignore) excludes the lab
  SSH key, vault password files and generated keys.
- **`host_key_checking = False` is for the lab only.** The servers are recreated
  all the time, so their host keys change. On real servers, keep it on.
- If a cryptography warning about DSA appears on every command, it is harmless:
  `export PYTHONWARNINGS=ignore` hides it.

## Repository structure

```text
.
├── 01-inventory-adhoc/
├── 02-first-playbook/
├── 03-variables-facts/
├── 04-templates-handlers/
├── 05-conditionals-loops/
├── 06-roles-collections/
├── 07-app-deployment/
├── 08-vault-secrets/
├── 09-dynamic-inventory/
├── 10-testing-linting/
├── 11-security-hardening/
├── 12-terraform-and-ansible/
├── app/                # the Node.js + MongoDB app, deployed in lab 7
├── lab-env/            # the four lab servers: Dockerfile, compose file, setup/reset scripts
├── quiz/               # interactive quiz on all twelve labs
├── LICENSE
└── README.md
```

Each numbered directory has its own README, `ansible.cfg` and inventory.

The app in `app/` is a copy of the one in the Docker lab notes, so this repository works on its own.

## Remove everything

`lab-env/reset.sh` gives you fresh servers, and keeps their image so it is fast.     
When you finish the series, or need the disk space back, this removes everything the labs created.     
`lab-env/setup.sh` builds it all again.

```bash
# Lab 12's servers, if they are still running
(cd 12-terraform-and-ansible/terraform && terraform destroy -auto-approve)

# the four lab servers, their volumes and network, and their image
docker compose -f lab-env/compose.yaml down --volumes --remove-orphans --rmi all
docker image rm ubuntu:24.04

# build cache
docker builder prune -af
```

For a fresh start, also delete the files the labs create on your Mac (all gitignored):     
the lab SSH key `lab-env/ssh/`, vault password files `.vault-pass*`, `08-vault-secrets/group_vars/all/vault.yml`,
`08-vault-secrets/host_vars/`, `11-security-hardening/.keys/`, and Lab 12's `terraform.tfstate*` and `.terraform/`. `git status --ignored` lists them.

Notes:

- An error such as `No such image` or `not found` only means that thing
  is already gone.
- `docker builder prune` clears the build cache of the whole machine, not
  only these labs'.
- [Observability Lab Notes](../observability-lab-notes/) Lab 12 uses these
  servers: remove them after you finish it.

Check:     
`docker ps -a --filter label=lab.role` and `docker image ls ansible-lab-node` show nothing,     
and `docker network ls` has no `ansible-lab` or `tf-ansible`.

## License

[MIT](LICENSE)
