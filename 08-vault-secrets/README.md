# Session 8: Secrets with Ansible Vault

**Work from this directory:** `cd 08-vault-secrets`

**Goal:** keep passwords and tokens in git **encrypted**, use them in plays without typing them, and stop them from leaking into the output.  
Then handle two passwords (dev and prod) side by side, and rotate one.

**Starting state:** fresh lab servers.  
**Ending state:** `lb1` protects `/admin/` with a password from the vault; `app1` and `app2` each have a root-only token file, `app2` with its own "prod" token.

Read `group_vars/all/vars.yml` first, then `site.yml`.  
`vault.example.yml` holds the example secrets you will encrypt in Step 2.

## Golden rule

**A secret in git is always encrypted, and a secret in the output is a leak.** Encrypting the file is half the job.  
The other half is `no_log` and `diff: false` on every task that handles one.

## Prerequisites

    ansible --version                        # ansible-core 2.18 or later
    ansible-galaxy collection list community.general   # installed with the "ansible" package
    docker ps                                # lb1, app1, app2, db1 running

---

## Starting checks

    ansible all -m ping
    ls group_vars/all/        # only vars.yml

### Bootstrap

    ../lab-env/reset.sh

---

## Step 1: A play that needs a secret it does not have

**Do**

    ansible-playbook site.yml
    ansible lb1 -m debug -a var=admin_password

**Expect**

- The play fails on `Password file for the admin area` with only `"censored": "the output has been hidden due to the fact that 'no_log: true' was specified ..."`.
- The `debug` call explains it: `'vault_admin_password' is undefined`.

**Why**

`vars.yml` says `admin_password: "{{ vault_admin_password }}"`, and nothing defines `vault_admin_password` yet.  
That is the **vault indirection** pattern: the plain file names every secret and points to a `vault_` variable, and only the encrypted file holds the values.  
You can `grep` for a variable and see where it is used, without decrypting anything.

Note the side effect of `no_log`: it hides the error **message** too.  
When a `no_log` task fails, ask for the variable with `debug` (Ansible masks it, see Step 4) to see what is wrong.

---

## Step 2: Encrypt the secrets file

**Do**

    cp vault.example.yml group_vars/all/vault.yml
    ansible-vault encrypt group_vars/all/vault.yml          # password: lab-vault-pass
    head -3 group_vars/all/vault.yml
    ansible-vault view group_vars/all/vault.yml
    ansible-playbook site.yml --ask-vault-pass
    curl -s -o /dev/null -w '%{http_code}\n' localhost:8080/admin/
    curl -s -u ops:change-me-1 localhost:8080/admin/

**Expect**

- The file now starts with `$ANSIBLE_VAULT;1.1;AES256` followed by hex lines.
- `view` shows the plain YAML again (after asking for the password).
- The play passes. `curl` without a password gets `401`; with `ops:change-me-1` it gets `admin area on lb1`.

**Why**

- `group_vars/all/` is a **folder**: Ansible loads every file in it, so plain and encrypted variables for the same group can sit side by side.
- Ansible decrypts in memory, on **your** machine. The servers only ever see the values the tasks send them (here: an htpasswd hash and a token file).
- The other `ansible-vault` subcommands: `create` (new encrypted file), `edit` (decrypt into `$EDITOR`, re-encrypt on save), `decrypt` (back to plain text, rarely what you want).

---

## Step 3: Stop typing the password

**Do**

    ansible app -b -a 'cat /etc/items/secrets.env'
    echo 'lab-vault-pass' > .vault-pass && chmod 600 .vault-pass

Uncomment `vault_password_file = .vault-pass` in `ansible.cfg`, then:

    ansible app -b -a 'cat /etc/items/secrets.env'
    ansible-vault view group_vars/all/vault.yml
    ansible-playbook site.yml

**Expect**

- The first command fails with `Attempting to decrypt but no vault secrets found`, even though it is not a playbook and does not use any secret.
- With the password file, everything runs with no prompt. The `cat` shows `ITEMS_API_TOKEN=$REDACTED$` (more on that in Step 4).
- `site.yml`: `changed=0`.

**Why**

- Ansible loads **all** `group_vars` that apply to a host, including the encrypted ones, for any command. So even an ad-hoc `cat` needs the password.
- The password file is outside git (`.gitignore` lists `.vault-pass*`). In a team, `vault_password_file` usually points to an **executable** script instead: Ansible runs it and reads the password from its output, so the script can fetch it from a password manager (`pass`, `op`, `bw`) or a CI secret.

---

## Step 4: What masking hides, and what it does not

**Do**

    ansible app1 -m debug -a var=items_api_token
    ansible app1 -m debug -a 'msg={{ items_api_token | b64encode }}'
    ansible-playbook site.yml --limit app1 --diff -e items_api_token=tok-2222-bbbb

Now remove the `diff: false` and `no_log: true` lines from the `Secrets file, readable by root only` task, and run:

    ansible-playbook site.yml --limit app1 --diff -e items_api_token=tok-3333-cccc

Put both lines back, then restore the real token:

    ansible-playbook site.yml --limit app1
    ansible app1 -b -a 'cat /etc/items/secrets.env'

**Expect**

- `var=items_api_token` prints `$REDACTED$`.
- The `b64encode` version prints `dG9rLTExMTEtYWFhYQ==`: the token, trivially decoded.
- With `diff: false` and `no_log`: only `changed: [app1]`.
- Without them: a diff with `-ITEMS_API_TOKEN=tok-2222-bbbb` and `+ITEMS_API_TOKEN=tok-3333-cccc` in plain text.

**Why**

Recent ansible-core versions (2.19+) remember every value they decrypt from a vault and replace it with `$REDACTED$` wherever it appears in the output.  
That is a safety net, not a guarantee:

- it matches the **exact string** only. A transformed secret (`b64encode`, `upper`, a substring, a password hash) is a different string;
- a secret that did not come from the vault (`-e`, a lookup, a registered result) is not known to it;
- older Ansible versions, and other tools that read the logs, do not mask at all.

So keep `no_log: true` on tasks that handle secrets, and `diff: false` on templates that contain them.  
`--diff` is the classic leak: it prints the **old** value too.

---

## Step 5: Two vault passwords, dev and prod

**Do**

Give `app2` its own token, encrypted with a **different** password, labelled `prod`:

    echo 'prod-vault-pass' > .vault-pass-prod && chmod 600 .vault-pass-prod
    mkdir -p host_vars
    ansible-vault encrypt_string --vault-id prod@.vault-pass-prod --encrypt-vault-id prod \
      'tok-9999-prod' --name items_api_token > host_vars/app2.yml
    cat host_vars/app2.yml
    ansible-playbook site.yml
    ansible app2 -m debug -a var=items_api_token
    ansible-playbook site.yml --vault-id prod@.vault-pass-prod
    ansible app -b -a 'cat /etc/items/secrets.env'

**Expect**

- `host_vars/app2.yml` is plain YAML with one encrypted **value**: `items_api_token: !vault |` then `$ANSIBLE_VAULT;1.2;AES256;prod`.
- Without the prod password, `app2` fails (censored again), and `debug` says `Attempt to use undecryptable variable`. `app1` is fine.
- With `--vault-id prod@...`: `app2 changed=1`. The token file shows `$REDACTED$` on both, but `docker exec app2 cat /etc/items/secrets.env` shows `tok-9999-prod`.

**Why**

- `encrypt_string` encrypts one value, not a whole file. The rest of the file stays readable and diffable. The cost: you cannot `view` it as easily.
- A **vault ID** (`prod@source`) is a label plus where to get the password (`@prompt`, a file, or a script). The label is written in the header (`;prod`) so Ansible tries the matching password first. Separate passwords mean people with the dev password cannot read production secrets.
- `--encrypt-vault-id` is needed because two passwords are now available (the default from `ansible.cfg`, and `prod`), and Ansible will not guess.

---

## Step 6: Rotate a secret and the vault password

**Do**

Change the vault password (re-encrypts the file):

    ansible-vault rekey group_vars/all/vault.yml --new-vault-password-file <(echo lab-vault-pass-2)
    ansible-vault view group_vars/all/vault.yml
    echo 'lab-vault-pass-2' > .vault-pass
    ansible-vault view group_vars/all/vault.yml

Change the admin password itself: run `ansible-vault edit group_vars/all/vault.yml`, set `vault_admin_password: change-me-2`, save, then:

    ansible-playbook site.yml --vault-id prod@.vault-pass-prod
    curl -s -o /dev/null -w '%{http_code} ' -u ops:change-me-1 localhost:8080/admin/
    curl -s -o /dev/null -w '%{http_code}\n' -u ops:change-me-2 localhost:8080/admin/

**Expect**

- After `rekey`, the old password file fails with `Decryption failed (no vault secrets were found that could decrypt)`; the new one works.
- The play changes `lb1` only (the htpasswd entry, then the reload).
- `401 200`: the old password is refused, the new one accepted.

**Why**

Two different rotations:

- `rekey` changes the password that **protects the file** (someone left the team). The secrets inside stay the same.
- `edit` + a run changes **the secret itself** (it leaked, or it expired). The servers get the new value only when the play runs.

Every edit or rekey rewrites the whole encrypted file, so `git diff` shows the whole file as changed and cannot tell you *which* secret changed.  
Commit messages matter more for vault files.

---

## End of Session 8: checkpoint

    ansible-playbook site.yml --vault-id prod@.vault-pass-prod   # changed=0
    head -1 group_vars/all/vault.yml                             # $ANSIBLE_VAULT;1.1;AES256
    git status --short --ignored .                               # .vault-pass* ignored

Session 9 starts from fresh servers.

---

## Tear down

Stopping here? Remove everything the labs created, so nothing is left on your machine:

    ../lab-env/teardown.sh

It ends with `No lab servers, networks or images left.`  
It also deletes the vault password files, `group_vars/all/vault.yml` and `host_vars/` you created: copy them elsewhere first if you want to keep them.  
Your edits to the lab files are kept and listed: `git restore <file>` undoes one.  
The next lab's Bootstrap (`../lab-env/reset.sh`) builds everything again.  
Going straight on to the next lab? Skip this step.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `Attempting to decrypt but no vault secrets found` | No password given: `--ask-vault-pass`, `--vault-password-file`, or `vault_password_file` in `ansible.cfg` |
| `Decryption failed (no vault secrets were found that could decrypt)` | Wrong password, or the file was encrypted with another vault ID |
| A `no_log` task fails with only `censored` | Ask for the variable: `ansible <host> -m debug -a var=<name>` shows the real error |
| `The vault-ids ... are available to encrypt` | Add `--encrypt-vault-id <label>` |
| `htpasswd ... requires passlib` | `python3-passlib` must be on the **server** (the first task installs it) |
| A plain `vault.yml` was committed | Treat the secrets as leaked: rotate them, then rewrite history. Encrypting it now does not help |

## Done when you can, without looking

- [ ] explain the `vars.yml` / `vault.yml` indirection and why it helps
- [ ] encrypt, view, edit and rekey a vault file
- [ ] run playbooks with a prompt, a password file, and a vault ID
- [ ] encrypt a single value with `encrypt_string`
- [ ] say what output masking hides and what it does not
- [ ] protect a task with `no_log` and a template with `diff: false`

## Stretch ideas

- Replace `.vault-pass` with an executable `vault-pass.sh` that reads the password from your OS keychain (`security find-generic-password -w ...` on macOS).
- Add a git pre-commit hook that refuses any `vault.yml` not starting with `$ANSIBLE_VAULT`.
- Read the token from an environment variable with `lookup('ansible.builtin.env', 'ITEMS_API_TOKEN')` instead, and compare: where does the secret live now, and who can see it?
