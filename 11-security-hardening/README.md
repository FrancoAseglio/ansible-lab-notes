# Session 11: Security hardening

**Work from this directory:** `cd 11-security-hardening`

**Goal:** decide who can enter your servers and what they may do there, and apply that to every server at once.

**Starting state:** fresh lab servers.  
**Ending state:** all four servers hardened; `alice` (with sudo) and `bob` (without) can log in with their own keys; `harden.yml` reports `changed=0`.

New to Ansible? Do Steps 1 to 6 in order and skip [Going further](#going-further) for now.

## The idea in one minute

**Hardening means closing every door you do not need, and checking who holds a key to the others.**

Think of the servers as a building:

| In a building | On a server | In this lab |
|---|---|---|
| the front door | SSH | stricter settings |
| each person's own key | an SSH key | one for alice, one for bob |
| the key to the machine room | sudo | alice only |
| a badge that opens the front door | a group | `ssh-users` |
| a former employee returns the key | the account is removed | `state: absent` |

By hand, you would repeat all this on every server and hope you forgot nothing.

## The words you will meet

| Word | Plain meaning |
|---|---|
| **Public key** (`.pub`) | the lock. It goes on the server, and anyone may see it |
| **Private key** | the key that opens it. It never leaves its owner's computer |
| **sshd** | the program on the server that answers SSH |
| **sudoers** | the files that say who may use `sudo` |
| **Baseline** | the minimum that every server must respect |
| **Audit** | check without changing |
| **Lockout** | you changed the lock, and now you are outside |

> **Golden rule:** never change how you get in without proving that you can still get in.

## What the playbook does

The people are data, in [`group_vars/all.yml`](group_vars/all.yml):

```yaml
people:
  - name: alice
    sudo: true
  - name: bob
    sudo: false
```

[`harden.yml`](harden.yml) turns that into:

```text
1. create an SSH key for each person        on your computer
2. create the accounts, install the keys    on every server
3. write the sudo rights                    checked before use
4. make SSH stricter                        checked before use
5. log in again, to prove it still works
```

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    docker version               # Docker must be running
    ansible-galaxy collection list | grep -E 'ansible.posix|community.crypto'

Both collections come with the full `ansible` package.

### Bootstrap

    ../lab-env/reset.sh

Then check that all four servers answer:

    ansible all -m ping

---

## Step 1: Apply the baseline

**The idea:** same playbook, same rules, four servers.

**Do**

See the SSH settings before:

    ansible app1 -b -a 'sshd -T' | grep -E '^(maxauthtries|x11forwarding|allowgroups)'

Apply the baseline, then look again:

    ansible-playbook harden.yml
    ansible app1 -b -a 'sshd -T' | grep -E '^(maxauthtries|x11forwarding|allowgroups)'

**Expect**

| Setting | Before | After | Meaning |
|---|---|---|---|
| `maxauthtries` | 6 | 3 | fewer login attempts per connection |
| `x11forwarding` | yes | no | a feature nobody here needs |
| `allowgroups` | not there | `ssh-users` | only this group may log in |

`sshd -T` prints the settings that are **really in use**.

Run the playbook again: `changed=0`, as always.  
If a `[DEPRECATION WARNING]` appears, it is harmless: it is about a future version of Ansible.

---

## Step 2: Try the doors

**The idea:** do not trust the playbook, test it as a visitor would.

**Do**

This shortcut saves you from typing the SSH options every time.  
Paste it in your terminal:

    lab_ssh() { ssh -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR -o IdentitiesOnly=yes -p 2202 "$@"; }

**Predict first:** which of these three work?

    lab_ssh -i .keys/alice alice@127.0.0.1 id      # alice, with alice's key
    lab_ssh -i .keys/bob   bob@127.0.0.1 id        # bob, with bob's key
    lab_ssh -i .keys/bob   alice@127.0.0.1 id      # alice's account, with bob's key

<details>
<summary>Check your answer</summary>

The first two.  
The third says `Permission denied (publickey)`: bob's key does not open alice's account.

</details>

And who may use sudo?

    ansible app1 -b -a 'sudo -l -U alice'      # (ALL : ALL) ALL
    ansible app1 -b -a 'sudo -l -U bob'        # not allowed to run sudo

---

## Step 3: A typo that could have locked everyone out

**The idea:** a mistake in the sudo file breaks `sudo` for **everybody**, including Ansible.  
Then Ansible cannot repair it either.

**Do**

Add this broken line (a bracket is missing) at the end of `templates/sudoers-people.j2`:

    bob ALL=(ALL ALL

    ansible-playbook harden.yml --limit app1

**Expect**

The run fails with `failed to validate`, and a `syntax error` message.

    ansible app1 -b -a whoami

It still says `root`, so sudo works: the bad file was never installed.

**What happened**

You met `validate` in Session 4 with nginx.  
Here it protects the front door:

| File | Check |
|---|---|
| sudo rights | `visudo -cf %s` |
| SSH settings | `sshd -t -f %s` |

Remove the broken line before you go on.

---

## Step 4: Find out what someone changed

**The idea:** a preview is also an **audit**.  
It lists everything that is no longer as it should be.

**Do**

Someone secretly adds an extra key to alice's account:

    ssh-keygen -q -t ed25519 -N '' -C mallory -f /tmp/mallory
    ansible app1 -b -m shell -a "echo '$(cat /tmp/mallory.pub)' >> /home/alice/.ssh/authorized_keys"

Check all the servers, changing nothing:

    ansible-playbook harden.yml --check --diff

**Expect**

- app1 has `changed=1`, and the diff shows the `mallory` key with a `-`.
- The other three have `changed=0`: they are as they should be.

Now repair it, and delete the test key from your computer:

    ansible-playbook harden.yml
    rm /tmp/mallory /tmp/mallory.pub

**What happened**

```yaml
exclusive: true     # exactly these keys, and no others
```

Without this line, Ansible would only make sure that alice's key **is there**, and the extra key would stay forever.

---

## Step 5: Lock yourself out, safely

**The idea:** everyone makes this mistake once.  
Make it here, where it is free.

**Do**

This command allows only the group `staff`, and forgets that Ansible is not in it.  
It also skips the task that would have stopped you:

    ansible-playbook harden.yml --limit app2 --skip-tags guard \
      -e '{"ssh_login_group": "staff", "ssh_service_accounts": []}'
    ansible app2 -m ping

**Expect**

`Permission denied`.  
You are outside, and so is Ansible.

On a real server you would now need the provider's emergency console.  
Here you have `docker exec`:

    docker exec app2 sh -c 'rm /etc/ssh/sshd_config.d/05-hardening.conf && systemctl reload ssh'
    ansible app2 -m ping

You are back in.  
Now make the same mistake, but **without** skipping the guard:

    ansible-playbook harden.yml --limit app2 \
      -e '{"ssh_login_group": "staff", "ssh_service_accounts": []}'

**Expect**

It stops **before** touching SSH: `'ansible' is not in group 'staff' ... Ansible could not log in again`.

**What happened**

| Protection | When | What it does |
|---|---|---|
| the guard (`assert`) | before the change | refuses a change that would lock you out |
| the login test | right after | logs in again, to discover a problem at once |

Put app2 back to normal:

    ansible-playbook harden.yml

---

## Step 6: Someone leaves

**The idea:** removing a person from every server should be one line.

**Do**

In `group_vars/all.yml`, add `state: absent` to bob:

```yaml
  - name: bob
    sudo: false
    state: absent
```

    ansible-playbook harden.yml
    ansible all -a 'id bob'

**Expect**

`no such user`, four times.

**Predict first:** what if you had deleted bob's entry instead?

<details>
<summary>Check your answer</summary>

bob's account would still be there.  
Ansible forgets what you stop mentioning: it does not remove it.  
`state: absent` says "this must **not** exist".

</details>

Remove `state: absent` again and run `ansible-playbook harden.yml`, so bob is back for the checkpoint.

---

## End of Session 11: checkpoint

    ansible-playbook harden.yml                  # changed=0 on all servers
    ansible-playbook harden.yml --check --diff   # changed=0: nothing has drifted

You are ready for Session 12 when you can, without looking:

- [ ] say which half of an SSH key goes on the server
- [ ] explain why sudo and SSH files need `validate`
- [ ] use `--check --diff` as an audit
- [ ] explain what `exclusive: true` prevents
- [ ] explain how a lockout happens, and how to avoid it
- [ ] remove a person from every server

[Session 12](../12-terraform-and-ansible/) uses its own servers.

---

## Going further

Optional on a first pass.  
The **Core** set of the [quiz](../quiz/) covers only the steps above, so you can take it now; the full quiz asks about these topics too.

### Two traps with file names

| File | Trap |
|---|---|
| `/etc/sudoers.d/people` | sudo **ignores** files here with a dot in their name. `people.conf` would do nothing |
| `sshd_config.d/05-hardening.conf` | sshd keeps the **first** value it reads, in name order. `05-` must come before the image's `10-lab.conf` |

Both fail silently, so check the result with `sudo -l -U <user>` and `sshd -T`.

### Nobody can log in as root

    lab_ssh -i ../lab-env/ssh/id_ed25519 root@127.0.0.1 id

`Permission denied`, because of `PermitRootLogin no`.

### Where the keys come from

Here the playbook creates the keys, to keep the lab simple.  
In real life, people create their own and send you only the `.pub` file.  
`.keys/` is ignored by git, because private keys must never be committed.

alice may use sudo but has no password yet, so sudo would ask for one that does not exist.  
Setting passwords is a job for the vault (Session 8).

### Why the login test closes the connection first

Ansible keeps its SSH connection open for 60 seconds (`ControlPersist` in `ansible.cfg`).  
Without `reset_connection`, the test would use that open connection, and everything would look fine until it closed.

The guard checks `login_user`, the account used for SSH.  
With `become`, the current user is `root`, which would be the wrong one to check.

### More on audits

- Run `--check --diff` on a schedule, and you get a report whenever something drifts.
- On **fresh** servers this preview fails, because later tasks need the earlier ones to have really happened (Session 2).
- The login test is skipped in check mode.

### On real servers

Keep a second session open while you change SSH, and change one server at a time with `serial` (Session 7).

### Stretch ideas

- Add a firewall with `community.general.ufw`: deny incoming, allow 22 from everywhere and 80 only on `lb1`. Where does the "prove I can still log in" check go?
- Install and configure `unattended-upgrades` for security updates only.
- Give `alice` a password from the vault (`password: "{{ vault_alice_password | password_hash('sha512') }}"`) and make the hash stable with a `salt`, so the run stays idempotent.
- Compare with the DevSec `devsec.hardening` collection: which of its `ssh_hardening` settings would you adopt?

---

## Tear down

Stopping here? Remove everything the labs created, so nothing is left on your machine:

    ../lab-env/teardown.sh

It ends with `No lab servers, networks or images left.`  
It also deletes `.keys/`, the people's private keys created on your machine.  
Your edits to the lab files are kept and listed: `git restore <file>` undoes one.  
The next lab's Bootstrap (`../lab-env/reset.sh`) builds everything again.  
Going straight on to the next lab? Skip this step.

---

## Troubleshooting

| Symptom | Check |
|---|---|
| `Permission denied (publickey)` for Ansible itself | Locked out (Step 5): fix it from the console (`docker exec`), then run with the guard |
| `failed to validate` | Good: the server was not touched. Read the `stderr` for the line |
| A sudo rule has no effect | The file name has a `.` in it, or a later file overrides it: `sudo -l -U <user>` |
| An sshd setting has no effect | Another file sets it first: `sshd -T` shows the winner; rename yours with a lower number |
| `Group ssh-users does not exist` in `--check` | Check mode on fresh servers: apply once first |
| `lookup ... .keys/<name>.pub ... not found` | The key play did not run: do not use `--limit` to skip `localhost`, or run it with `--limit all,localhost` |
