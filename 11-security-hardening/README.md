# Session 11: Security hardening

**Work from this directory:** `cd 11-security-hardening`

**Goal:** give every server the same secure baseline: named accounts with their own SSH keys (and no others), sudo rights in a checked file, a strict SSH server.  
Use check mode as an audit, survive a lockout, and remove a person who leaves.

**Starting state:** fresh lab servers.  
**Ending state:** all four servers hardened; `alice` (with sudo) and `bob` (without) can log in with their own keys; `harden.yml` reports `changed=0`.

Read `group_vars/all.yml` first, then `harden.yml` and the two templates.

## Golden rule

**Never change how you get in without proving you can still get in.** A broken `sudoers` or `sshd_config` can lock out Ansible itself, and then Ansible cannot fix it.

## Prerequisites

    ansible --version            # ansible-core 2.18 or later
    ansible-galaxy collection list | grep -E 'ansible.posix|community.crypto'
    docker ps                    # lb1, app1, app2, db1 running

Both collections come with the `ansible` package.

---

## Starting checks

    ansible all -m ping
    ansible app1 -b -a 'sshd -T' | grep -E '^(maxauthtries|x11forwarding|allowgroups)'

**Expect:** `maxauthtries 6`, `x11forwarding yes`, and no `allowgroups`: the defaults.

### Bootstrap

    ../lab-env/reset.sh

---

## Step 1: Apply the baseline

**Do**

    ansible-playbook harden.yml
    ls .keys/
    ansible-playbook harden.yml

**Expect**

- First play, on `localhost`: two key pairs created in `.keys/` (`alice`, `alice.pub`, `bob`, `bob.pub`).
- Second play: `changed=7` on each server, and `RUNNING HANDLER [Reload sshd]`, then `Prove that Ansible can still log in` → `ok`.
- Second run: `changed=0` everywhere.

**Why**

- `community.crypto.openssh_keypair` creates each person's key **on your machine**. In real life people bring their own public key and only the `.pub` file goes into the repository. The private keys never do (`.keys/` is gitignored).
- `authorized_key` with `exclusive: true` makes the file contain **exactly** the keys you list. Step 4 shows why that matters.
- Two files are written **with `validate:`**: Ansible writes the new content to a temporary file, runs the check command on it (`%s` is its path), and only replaces the real file if the check passes.

---

## Step 2: Who can get in, and as whom

**Do**

    S="-o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR -o IdentitiesOnly=yes"
    ssh $S -i .keys/alice -p 2202 alice@127.0.0.1 id
    ssh $S -i .keys/bob   -p 2202 bob@127.0.0.1 id
    ssh $S -i .keys/bob   -p 2202 alice@127.0.0.1 id
    ssh $S -i ../lab-env/ssh/id_ed25519 -p 2202 root@127.0.0.1 id
    ansible app1 -b -a 'sudo -l -U alice'
    ansible app1 -b -a 'sudo -l -U bob'
    ansible app1 -b -a 'sshd -T' | grep -E '^(maxauthtries|x11forwarding|allowgroups|permitrootlogin)'

(In zsh, write `${=S}` instead of `$S`.)

**Expect**

- `alice` and `bob`: `uid=...` with `ssh-users` among the groups.
- Bob's key for `alice`, and anything for `root`: `Permission denied (publickey)`.
- `alice` may run `(ALL : ALL) ALL`; `bob is not allowed to run sudo`.
- `maxauthtries 3`, `x11forwarding no`, `allowgroups ssh-users`, `permitrootlogin no`.

**Why**

- `sshd -T` prints the **effective** configuration, after all includes. Always check that instead of reading files: sshd keeps the **first** value it reads for a setting, and reads `sshd_config.d/*.conf` in name order. That is why the file is called `05-hardening.conf`: it must come before the image's `10-lab.conf`.
- The sudoers file is `/etc/sudoers.d/people`, **without a dot**. sudo silently ignores files in that folder whose names contain a `.`, so a file called `people.conf` would never be read. That is a classic "my sudo rule does nothing" bug.
- `alice` has sudo rights but no password, so a real `sudo` would ask for one she does not have. Setting passwords is a job for the vault (Session 8).

---

## Step 3: Validation saves the server

**Do**

Add a broken line at the end of `templates/sudoers-people.j2`:

    bob ALL=(ALL ALL

Run `ansible-playbook harden.yml --limit app1`, then remove the line again.  
Next, in `templates/sshd-hardening.conf.j2`, change `MaxAuthTries 3` to `MaxAuthTries three` and run it again.  
Undo that too, then:

    ansible app1 -b -a 'sshd -T' | grep maxauthtries
    ansible app1 -m ping

**Expect**

- First run: `failed to validate`, with visudo's `syntax error` and `bob ALL=(ALL ALL` underlined.
- Second run: `failed to validate`, `MaxAuthTries integer value invalid`.
- Afterwards `maxauthtries 3` and `pong`: both files on the server are unchanged.

**Why**

Without `validate:`, the first mistake would install a sudoers file that `sudo` refuses to read.  
**Every** `become` would fail from then on, including the one Ansible needs to fix it.  
The second would make sshd refuse to start after a restart.  
`validate` turns both into a failed task on your screen instead of a broken server.  
Other files worth validating: nginx (`nginx -t -c %s`, Session 4), `/etc/fstab`, firewall rules.

---

## Step 4: Exclusive keys, and check mode as an audit

**Do**

Someone adds an extra key to `alice`'s account by hand, and someone else turns on agent forwarding:

    ssh-keygen -q -t ed25519 -N '' -C mallory -f /tmp/mallory
    ansible app1 -b -m shell -a "echo '$(cat /tmp/mallory.pub)' >> /home/alice/.ssh/authorized_keys"
    ansible app1 -b -a 'sed -i "s/AllowAgentForwarding no/AllowAgentForwarding yes/" /etc/ssh/sshd_config.d/05-hardening.conf'

Now audit, without changing anything, then fix:

    ansible-playbook harden.yml --check --diff
    ansible-playbook harden.yml
    ansible app1 -b -a 'grep -c ssh- /home/alice/.ssh/authorized_keys'

**Expect**

- The audit shows `changed` only on `app1`: the `mallory` key line with a `-`, and `-AllowAgentForwarding yes` / `+AllowAgentForwarding no`. The other servers: `changed=0`, so they are compliant.
- The real run removes both. `grep -c` prints `1`.

**Why**

- Without `exclusive: true`, `authorized_key` only **adds** keys, and an extra key (a backdoor, or a forgotten laptop) would stay forever.
- `--check --diff` on an already-hardened fleet is a **compliance report**: every `changed` is drift from the baseline. Run it on a schedule to detect drift. (On fresh servers it fails instead, because later tasks depend on earlier changes. Session 2 shows the same thing.)
- `Prove that Ansible can still log in` shows as **skipped** in check mode: `wait_for_connection` does not run there.

---

## Step 5: The lockout

**Do**

Pretend someone renames the login group and forgets the service account.  
Skip the guard task (tag `guard`) to see what it protects against:

    ansible-playbook harden.yml --limit app2 --skip-tags guard \
      -e '{"ssh_login_group": "staff", "ssh_service_accounts": []}'
    ansible app2 -m ping

You have just lost SSH access to `app2`.  
Use the "console" (on a real server: the cloud provider's serial console, or a rescue boot):

    docker exec app2 sh -c 'rm /etc/ssh/sshd_config.d/05-hardening.conf && systemctl reload ssh'
    ansible app2 -m ping

Now try the same mistake **with** the guard:

    ansible-playbook harden.yml --limit app2 \
      -e '{"ssh_login_group": "staff", "ssh_service_accounts": []}'
    ansible-playbook harden.yml

**Expect**

- Without the guard: sshd is reloaded with `AllowGroups staff`, then `Prove that Ansible can still log in` fails after 10 seconds: `ansible@127.0.0.1: Permission denied (publickey)`. `ping` fails the same way.
- After the console fix: `pong`.
- With the guard: `'ansible' is not in group 'staff'. With AllowGroups staff, Ansible could not log in again.` and sshd is **not** touched.
- The last normal run restores the baseline on `app2`.

**Why**

Two safety nets, at two moments:

- The **guard** (`assert`, before the change) prevents the mistake. It checks the **SSH login user**, not `ansible_user_id`: with `become` that is `root`.
- The **post-check** (`flush_handlers`, `reset_connection`, `wait_for_connection`) detects it right away. Without `reset_connection`, Ansible would keep using the SSH connection it already has open (`ControlPersist=60s` in `ansible.cfg`), and everything would look fine for another minute. Then you would be locked out, long after the run reported success.

On real servers, also keep a second session open while you change SSH, and roll SSH changes out with `serial` (Session 7).

---

## Step 6: Someone leaves

**Do**

In `group_vars/all.yml`, add `state: absent` to `bob`:

    - name: bob
      sudo: false
      state: absent

Then:

    ansible-playbook harden.yml
    ansible all -a 'id bob'
    ansible app1 -a 'ls /home'
    ssh $S -i .keys/bob -p 2202 bob@127.0.0.1 id

**Expect**

- `changed: [...] => (item=bob: absent)` on every server.
- `id: 'bob': no such user` four times. `/home` lists only `alice` and `ansible`.
- `Permission denied (publickey)`.

**Why**

Offboarding is one line in one file, applied to every server at once, with a record in git of who removed access and when.  
Keeping the user in the list with `state: absent`, instead of deleting the entry, makes sure the account is removed from servers you have not touched in months.  
`remove: true` deletes the home folder, and the keys in it.  
Remove `state: absent` again before you finish, so that `bob` is back for the checkpoint.

---

## End of Session 11: checkpoint

    ansible-playbook harden.yml                  # changed=0 on all servers
    ansible-playbook harden.yml --check --diff   # changed=0: no drift
    ansible all -b -a 'sshd -T' | grep allowgroups

Session 12 starts from fresh servers.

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

## Done when you can, without looking

- [ ] manage users and their keys, with `exclusive` keys
- [ ] write sudoers and sshd drop-ins with `validate:`
- [ ] read the effective SSH configuration with `sshd -T`
- [ ] use `--check --diff` as a compliance audit
- [ ] guard against, and detect, an SSH lockout
- [ ] remove a person from every server with one line

## Stretch ideas

- Add a firewall with `community.general.ufw`: deny incoming, allow 22 from everywhere and 80 only on `lb1`. Where does the "prove I can still log in" check go?
- Install and configure `unattended-upgrades` for security updates only.
- Give `alice` a password from the vault (`password: "{{ vault_alice_password | password_hash('sha512') }}"`) and make the hash stable with a `salt`, so the run stays idempotent.
- Compare with the DevSec `devsec.hardening` collection: which of its `ssh_hardening` settings would you adopt?
