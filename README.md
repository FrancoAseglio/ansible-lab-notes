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

Every lab has the same shape:

- **The idea in one minute** and a list of new words, in plain language.
- **Numbered steps**, each with its reason, what to type and what to expect. Some ask you to predict the result first, with the answer hidden until you click.
- **Going further**, with the details. New to Ansible? Skip it the first time, and come back before the full quiz.

Test yourself afterwards with the [interactive quiz](quiz/): open `quiz/index.html` in a browser.  
Its **Core** set covers only the numbered steps, so you can use it right after each lab.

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

Remove everything when you are done (servers, image and the files the labs created):

    ./lab-env/teardown.sh

The containers run **privileged** (systemd needs it) and accept the lab key only.  
They are for learning on your own machine: never expose them.

## Prerequisites

- [Ansible](https://docs.ansible.com/ansible/latest/installation_guide/) with ansible-core 2.18 or later. The full `ansible` package includes the collections the labs use (`community.general`, `community.docker`, `ansible.posix`, `community.crypto`, `amazon.aws`)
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

- **Run each lab from its own directory.** Each has its own `ansible.cfg` and inventory. Ansible reads `ansible.cfg` from the current folder.
- **Read the recap.** `ok`, `changed`, `failed`, `skipped`: the labs teach you to predict it before every run, and to expect `changed=0` on the second one.
- **Never commit secrets.** The repo's [`.gitignore`](.gitignore) excludes the lab SSH key, vault password files and generated keys.
- **`host_key_checking = False` is for the lab only.** The servers are recreated all the time, so their host keys change. On real servers, keep it on.
- If a cryptography warning about DSA appears on every command, it is harmless: `export PYTHONWARNINGS=ignore` hides it.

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

Every lab works the same way:

- **Start:** the lab's Bootstrap runs `../lab-env/reset.sh`, which gives you fresh servers (building them if needed).
- **End:** the lab's Tear down runs `../lab-env/teardown.sh`, which removes everything the labs created:
  - the four servers, their volumes, the `ansible-lab` network and the `ansible-lab-node` image
  - Lab 12's servers and `tf-ansible` network, if any are left
  - the gitignored files the labs create on your machine: the lab SSH key, Ansible's cache, Galaxy collections, vault files, generated keys, Terraform state and the generated inventory

Going straight on to the next lab? Skip the tear down: the next Bootstrap resets the servers anyway.

The script keeps two things:

- **Your edits to the lab files.** It lists them; `git restore <file>` undoes one.
- **Docker's build cache**, so the next build is quick. It is shared with every other project on your machine. To clear it anyway: `docker builder prune -af`.

Notes:

- [Observability Lab Notes](../observability-lab-notes/) Lab 12 uses these servers: tear down after you finish it.

Check:  
`docker ps -a --filter label=lab.role` and `docker image ls ansible-lab-node` show nothing,  
and `docker network ls` has no `ansible-lab` or `tf-ansible`.

## License

[MIT](LICENSE)
