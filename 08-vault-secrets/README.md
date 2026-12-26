# Session 8: Secrets with Ansible Vault

**Work from this directory:** `cd 08-vault-secrets`

**Goal:** keep passwords in your project without anyone being able to read them.

**Starting state:** fresh lab servers.  
**Ending state:** `lb1` protects `/admin/` with a password from the vault; `app1` and `app2` each have a token file that only root can read.

New to Ansible? Do Steps 1 to 5 in order and skip [Going further](#going-further) for now.

## The idea in one minute

**Ansible Vault is a safe for your secrets. The locked safe can go in git; the key stays with you.**

Playbooks often need passwords, and playbooks live in git, where many people can read them.

| | Plain file | With Vault |
|---|---|---|
| What git stores | `password: change-me-1` | `$ANSIBLE_VAULT;1.1;AES256` and a lot of digits |
| Who can read it | anyone with the repository | only people with the vault password |
| What changes in your playbook | | nothing |

## Two kinds of password

This is the part that confuses most people:

| Password | It is | In this lab |
|---|---|---|
| the **vault password** | the key of the safe | `lab-vault-pass` |
| the **secrets** | what is inside the safe | `change-me-1`, `tok-1111-aaaa` |

## The words you will meet

| Word | Plain meaning |
|---|---|
| **Encrypt** | lock a file, so it is unreadable without the key |
| `ansible-vault` | the command that locks and unlocks files |
| **Token** | a password for programs instead of people |
| `no_log` | "do not show this task's details on screen" |

## How the files fit together

```text
group_vars/all/
├── vars.yml      plain:   admin_password: "{{ vault_admin_password }}"
└── vault.yml     locked:  vault_admin_password: change-me-1      (you create it in Step 2)
```

`group_vars/all/` is a folder this time, and Ansible loads every file in it.  
The plain file says **which** secrets exist, and the locked file holds their **values**.  
You can see where a password is used without opening the safe.

## Prerequisites

    ansible --version                                  # ansible-core 2.18 or later
    ansible-galaxy collection list community.general   # comes with the "ansible" package
    docker version                                     # Docker must be running

### Bootstrap

    ../lab-env/reset.sh

Then check that all four servers answer:

    ansible all -m ping

---

## Step 1: A playbook with a missing secret

**The idea:** see what happens when the safe does not exist yet.

**Do**

    ansible-playbook site.yml

It fails on `Password file for the admin area`, and the message is hidden (`censored`).  
Ask for the variable to see the real reason:

    ansible lb1 -m debug -a var=admin_password

**Expect**

`'vault_admin_password' is undefined`: the plain file points to a value that nobody has given yet.

---

## Step 2: Create the safe

**The idea:** write the secrets in a file, then lock it.

**Do**

    cp vault.example.yml group_vars/all/vault.yml
    ansible-vault encrypt group_vars/all/vault.yml

It asks for a new vault password, twice.  
Type `lab-vault-pass`.

    cat group_vars/all/vault.yml                     # locked: only digits
    ansible-vault view group_vars/all/vault.yml      # asks for the key, then shows the content

Now run the playbook and give it the key:

    ansible-playbook site.yml --ask-vault-pass

**Expect**

The play works.  
Try the protected page without and with its password:

    curl -s -o /dev/null -w '%{http_code}\n' localhost:8080/admin/     # 401: refused
    curl -s -u ops:change-me-1 localhost:8080/admin/                   # admin area on lb1

**What happened**

Ansible opened the safe in memory, on **your** computer.  
The file on disk stays locked, and the servers never receive the vault password.

---

## Step 3: Stop typing the key

**The idea:** keep the key in a file that git ignores.

**Do**

    echo 'lab-vault-pass' > .vault-pass
    chmod 600 .vault-pass              # only you can read it

In [`ansible.cfg`](ansible.cfg), remove the `#` in front of this line:

```ini
vault_password_file = .vault-pass
```

    ansible-playbook site.yml

**Expect**

No question asked, and `changed=0`.

Check that git will never take the key:

    git check-ignore -v .vault-pass

It prints the rule in `.gitignore` that excludes the file.

**What happened**

You now need the key for **every** command in this folder, even a `ping`.  
Ansible loads all the variables of a server first, and some of them are locked.  
The file gives the key automatically.

---

## Step 4: Keep secrets off the screen

**The idea:** a locked file is only half the job.  
A password printed in a log has leaked too.

**Do**

    ansible app1 -m debug -a var=items_api_token

**Expect**

`$REDACTED$` instead of the token: recent versions of Ansible hide the values that come from the vault.

That does not cover every case, so [`site.yml`](site.yml) adds its own protection:

```yaml
      diff: false      # --diff would print the old and new token
      no_log: true     # do not show this task's details
```

The price is what you saw in Step 1: when such a task fails, the reason is hidden too.

The real token is on the server, where only root can read it:

    docker exec app1 cat /etc/items/secrets.env

> **Golden rule:** a secret in git is always encrypted, and a secret in the output is a leak.

---

## Step 5: Change a secret

**The idea:** passwords must be changed sometimes, for example when someone else has seen them.

**Do**

    EDITOR=nano ansible-vault edit group_vars/all/vault.yml

It opens the unlocked content.  
Change `change-me-1` to `change-me-2`, then save and close: in nano, `Ctrl+O`, `Enter`, `Ctrl+X`.  
Ansible locks the file again by itself.

**Predict first:** which password works on the site right now, before you run the playbook?

<details>
<summary>Check your answer</summary>

Still the old one.  
You changed your file, not the server.

</details>

    ansible-playbook site.yml
    curl -s -o /dev/null -w '%{http_code}\n' -u ops:change-me-1 localhost:8080/admin/     # 401
    curl -s -o /dev/null -w '%{http_code}\n' -u ops:change-me-2 localhost:8080/admin/     # 200

---

## End of Session 8: checkpoint

    ansible-playbook site.yml                       # changed=0
    head -1 group_vars/all/vault.yml                # $ANSIBLE_VAULT;1.1;AES256

You are ready for Session 9 when you can, without looking:

- [ ] tell the vault password from the secrets inside
- [ ] encrypt, view and edit a file
- [ ] run a playbook that needs the vault, with a question and with a file
- [ ] say what `no_log` does, and what it costs
- [ ] explain why editing the vault does not change the servers

Going on to another lab? To put `ansible.cfg` back: `git restore ansible.cfg`.

[Session 9](../09-dynamic-inventory/) starts from fresh servers.

---

## Going further

Optional on a first pass.  
The **Core** set of the [quiz](../quiz/) covers only the steps above, so you can take it now; the full quiz asks about these topics too.  
These sections continue from the end of Step 5, in this order.

### What hiding does not hide

Ansible 2.19 and later replace a vault value with `$REDACTED$`, but only when it appears **exactly** as it was.  
Change its form and it gets through:

    ansible app1 -m debug -a 'msg={{ items_api_token | b64encode }}'

That is the token in base64, which anyone can decode.  
Values that do not come from the vault (`-e`, for example) are not hidden either.  
Older versions hide nothing.

To see a leak happen, remove `diff: false` and `no_log: true` from the `Secrets file` task and run:

    ansible-playbook site.yml --limit app1 --diff -e items_api_token=tok-3333-cccc

The new token is printed in plain text.  
Put both lines back, then restore the real token:

    ansible-playbook site.yml --limit app1

### Two keys: dev and prod

Give app2 its own token, locked with a **different** key called `prod`:

    echo 'prod-vault-pass' > .vault-pass-prod && chmod 600 .vault-pass-prod
    mkdir -p host_vars
    ansible-vault encrypt_string --vault-id prod@.vault-pass-prod --encrypt-vault-id prod \
      'tok-9999-prod' --name items_api_token > host_vars/app2.yml
    cat host_vars/app2.yml

- `encrypt_string` locks **one value**, and the rest of the file stays readable.
- `prod@.vault-pass-prod` is a **vault ID**: a label, then where to find the key.
- `--encrypt-vault-id` says which key to use, because two are now available.

Without the second key, app2 fails.  
With it, everything works:

    ansible-playbook site.yml --vault-id prod@.vault-pass-prod
    docker exec app2 cat /etc/items/secrets.env

People who have only the dev key cannot read the production secrets.

### Changing the key itself

    ansible-vault rekey group_vars/all/vault.yml --new-vault-password-file <(echo lab-vault-pass-2)
    echo 'lab-vault-pass-2' > .vault-pass
    ansible-vault view group_vars/all/vault.yml

| Command | Changes | Use it when |
|---|---|---|
| `edit`, then run the playbook | a secret | the secret leaked or expired |
| `rekey` | the vault password | someone who knew it left the team |

`rekey` does not change the secrets inside.  
A person who already read them still knows them.

### Working in a team

- `vault_password_file` can be a **script** that asks a password manager for the key.
- Every edit rewrites the whole locked file, so `git diff` cannot show which secret changed. Say it in the commit message.
- `ansible-vault create` starts a new locked file, and `decrypt` unlocks one for good, which is rarely what you want.

### Stretch ideas

- Replace `.vault-pass` with an executable `vault-pass.sh` that reads the password from your OS keychain (`security find-generic-password -w ...` on macOS).
- Add a git pre-commit hook that refuses any `vault.yml` not starting with `$ANSIBLE_VAULT`.
- Read the token from an environment variable with `lookup('ansible.builtin.env', 'ITEMS_API_TOKEN')` instead, and compare: where does the secret live now, and who can see it?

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
