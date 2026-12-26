window.Quiz.questionData.push({
  "id": "security-hardening",
  "title": "Security hardening",
  "short": "Hardening",
  "description": "Lab 11: users and exclusive keys, sudoers and sshd with validate, drift audits and avoiding a lockout.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Keys",
      "assessmentArea": "fundamentals",
      "source": "11-security-hardening/harden.yml",
      "prompt": "What does `exclusive: true` change on `ansible.posix.authorized_key`?",
      "options": [
        "The key cannot be used with sudo",
        "Only one user may log in at a time",
        "The key is added only if the file is empty",
        "The file will contain exactly the listed keys; any other key is removed"
      ],
      "correct": 3,
      "explanation": "Without it, the module only adds keys, so an extra key added by hand (in Lab 11, `mallory`) would stay forever."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "sudoers",
      "assessmentArea": "repo-recall",
      "source": "11-security-hardening/README.md",
      "prompt": "Why is the sudoers drop-in called `/etc/sudoers.d/people` and not `people.conf`?",
      "options": [
        "sudo only reads files whose names start with a letter",
        "sudo silently ignores files in `sudoers.d` whose names contain a dot",
        "`.conf` files need a different syntax",
        "The name must match the group name"
      ],
      "correct": 1,
      "explanation": "A rule in `people.conf` would simply never apply. `sudo -l -U <user>` shows what is really in effect."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "core": true,
      "category": "validate",
      "assessmentArea": "repo-recall",
      "source": "11-security-hardening/harden.yml",
      "prompt": "Match each file with the `validate:` command that protects it:",
      "pairs": [
        {
          "left": "`/etc/sudoers.d/people`",
          "right": "`visudo -cf %s`"
        },
        {
          "left": "`/etc/ssh/sshd_config.d/05-hardening.conf`",
          "right": "`sshd -t -f %s`"
        },
        {
          "left": "`/etc/nginx/nginx.conf` (Session 4)",
          "right": "`nginx -t -c %s`"
        }
      ],
      "explanation": "A broken sudoers file would break every `become`, including the one Ansible needs to fix it. `validate` turns that into a failed task instead."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "sshd",
      "assessmentArea": "fundamentals",
      "source": "11-security-hardening/README.md",
      "prompt": "sshd uses the first value it reads for a setting, and reads `sshd_config.d/*.conf` in name order. That is why the hardening file is named `05-...`, before the image's `10-lab.conf`.",
      "correct": true,
      "explanation": "Check the effective result with `sshd -T`, not by reading files."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "Lockout",
      "assessmentArea": "repo-recall",
      "source": "11-security-hardening/README.md",
      "prompt": "Without the guard, `AllowGroups staff` is applied and Ansible's user is not in `staff`. Why would a run without `reset_connection` still look fine for about a minute?",
      "options": [
        "`wait_for_connection` retries for 60 seconds",
        "sshd applies new settings after 60 seconds",
        "Ansible reuses the SSH connection it already has open (`ControlPersist=60s`); new logins are refused",
        "The handler runs at the end of the next play"
      ],
      "correct": 2,
      "explanation": "The open master connection hides the lockout. `meta: reset_connection` forces a fresh login, so `wait_for_connection` fails right away instead."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "Lockout",
      "assessmentArea": "artifact-application",
      "source": "11-security-hardening/harden.yml",
      "prompt": "The lockout guard checks the SSH login user, not `ansible_user_id`. Why?",
      "options": [
        "With `become: true`, `ansible_user_id` is `root`, not the account Ansible logs in with",
        "`ansible_user_id` is a secret",
        "The login user is faster to look up",
        "`ansible_user_id` is only set on Windows"
      ],
      "correct": 0,
      "explanation": "The guard needs `ansible_user` (or the configured `remote_user`): the account that must stay in `AllowGroups`."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Audits",
      "assessmentArea": "fundamentals",
      "source": "11-security-hardening/README.md",
      "prompt": "How can `harden.yml` serve as a compliance audit on servers that were already hardened?",
      "options": [
        "Run it with `--syntax-check`",
        "Run it with `--list-tasks`",
        "Run it with `--check --diff`: every `changed` is drift from the baseline, and nothing is modified",
        "Run it with `-vvv` and read the debug output"
      ],
      "correct": 2,
      "explanation": "Check mode on a configured fleet reports exactly what does not comply. On fresh servers it fails instead, because later tasks depend on earlier changes."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "category": "sshd",
      "assessmentArea": "fundamentals",
      "source": "11-security-hardening/README.md",
      "prompt": "Write the ad-hoc command that prints the effective SSH server configuration on `app1` (it needs root).",
      "placeholder": "ansible app1 ...",
      "acceptedAnswers": [
        "ansible app1 -b -a 'sshd -T'",
        "ansible app1 -b -a \"sshd -T\"",
        "ansible app1 -b -m command -a 'sshd -T'",
        "ansible app1 --become -a 'sshd -T'",
        "ansible app1 -a 'sshd -T' -b"
      ],
      "canonicalAnswer": "ansible app1 -b -a 'sshd -T'",
      "explanation": "`sshd -T` prints every setting after all includes, so you see the winner, not just one file's content."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "SSH keys",
      "assessmentArea": "fundamentals",
      "source": "11-security-hardening/README.md",
      "prompt": "Which half of an SSH key goes on the server?",
      "options": [
        "The public key (`.pub`)",
        "The private key",
        "Both",
        "Neither: the server creates its own"
      ],
      "correct": 0,
      "explanation": "The public key is the lock, and anyone may see it. The private key never leaves the computer of its owner."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Removing a person",
      "assessmentArea": "fundamentals",
      "source": "11-security-hardening/README.md",
      "prompt": "bob leaves. You delete the `bob` entry from `people` instead of adding `state: absent`, and run the playbook. What happens to the account?",
      "options": [
        "It is removed from every server",
        "It is locked but not removed",
        "It stays on the servers",
        "The run fails"
      ],
      "correct": 2,
      "explanation": "Ansible forgets what you stop mentioning; it does not remove it. `state: absent` says that the account must not exist."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Lockout",
      "assessmentArea": "fundamentals",
      "source": "11-security-hardening/README.md",
      "prompt": "What is the danger when you change the SSH settings of a server?",
      "options": [
        "The server becomes slower",
        "You can lock everyone out, including Ansible, which then cannot repair it",
        "The inventory is deleted",
        "The packages must be installed again"
      ],
      "correct": 1,
      "explanation": "That is why the lab checks the new file with `validate`, uses a guard before the change, and logs in again right after."
    }
  ]
});
