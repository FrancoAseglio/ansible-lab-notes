window.Quiz.questionData.push({
  "id": "vault-secrets",
  "title": "Secrets with Ansible Vault",
  "short": "Vault",
  "description": "Lab 8: encrypted files and values, password files, vault IDs, rekeying, no_log and output masking.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Layout",
      "assessmentArea": "repo-recall",
      "source": "08-vault-secrets/group_vars/all/vars.yml",
      "prompt": "Why does `vars.yml` contain `admin_password: \"{{ vault_admin_password }}\"` instead of the password itself?",
      "options": [
        "Ansible requires secrets to start with `vault_`",
        "Vault cannot encrypt variables without a prefix",
        "So every secret is named and findable with grep in a plain file, while its value lives only in the encrypted `vault.yml`",
        "It makes the playbook run faster"
      ],
      "correct": 2,
      "explanation": "This indirection keeps the encrypted file small and the plain file readable: you see which variables are secret without decrypting anything."
    },
    {
      "type": "command",
      "difficulty": "Easy",
      "core": true,
      "category": "ansible-vault",
      "assessmentArea": "fundamentals",
      "source": "08-vault-secrets/README.md",
      "prompt": "Write the command that encrypts the existing file `group_vars/all/vault.yml` in place.",
      "placeholder": "ansible-vault ...",
      "acceptedAnswers": [
        "ansible-vault encrypt group_vars/all/vault.yml"
      ],
      "canonicalAnswer": "ansible-vault encrypt group_vars/all/vault.yml",
      "explanation": "The file then starts with `$ANSIBLE_VAULT;1.1;AES256`. `view` and `edit` work on it without leaving a plain copy behind."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Password file",
      "assessmentArea": "repo-recall",
      "source": "08-vault-secrets/README.md",
      "prompt": "In Lab 8, an ad-hoc `cat` on the app servers needs the vault password too, even though it uses no secret.",
      "correct": true,
      "explanation": "Ansible loads every `group_vars` file that applies to the hosts, encrypted ones included, for any command. That is why the lab sets `vault_password_file` in `ansible.cfg`."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "Output masking",
      "assessmentArea": "repo-recall",
      "source": "08-vault-secrets/README.md",
      "prompt": "Recent ansible-core prints `$REDACTED$` for `var=items_api_token`. Which of these still prints the secret in clear text?",
      "options": [
        "`msg: \"{{ items_api_token | b64encode }}\"`",
        "A template task with `diff: false`",
        "`debug: var=items_api_token`",
        "A task with `no_log: true`"
      ],
      "correct": 0,
      "explanation": "Masking matches the exact decrypted string. Transformed values, values passed with `-e`, and old Ansible versions are not masked, so `no_log` and `diff: false` are still needed."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Leaks",
      "assessmentArea": "fundamentals",
      "source": "08-vault-secrets/README.md",
      "prompt": "Why does the secrets template task in Lab 8 have `diff: false`?",
      "options": [
        "It makes the task idempotent",
        "It disables check mode for that task",
        "Templates with secrets cannot be compared",
        "With `--diff`, Ansible would print the old and the new content of the file, including the token"
      ],
      "correct": 3,
      "explanation": "`--diff` is a classic leak because it shows the previous value too. `no_log` hides the task result; `diff: false` hides the file content."
    },
    {
      "type": "command",
      "difficulty": "Advanced",
      "category": "Vault IDs",
      "assessmentArea": "repo-recall",
      "source": "08-vault-secrets/README.md",
      "prompt": "Write the command that runs `site.yml` with the extra vault ID `prod`, whose password is in `.vault-pass-prod` (the default password comes from `ansible.cfg`).",
      "placeholder": "ansible-playbook site.yml ...",
      "acceptedAnswers": [
        "ansible-playbook site.yml --vault-id prod@.vault-pass-prod",
        "ansible-playbook --vault-id prod@.vault-pass-prod site.yml",
        "ansible-playbook site.yml --vault-id prod@./.vault-pass-prod"
      ],
      "canonicalAnswer": "ansible-playbook site.yml --vault-id prod@.vault-pass-prod",
      "explanation": "A vault ID is `label@source`, where the source is a file, a script, or `prompt`. The label is written in the encrypted header (`;prod`), so Ansible tries the matching password first."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "category": "ansible-vault",
      "assessmentArea": "fundamentals",
      "source": "08-vault-secrets/README.md",
      "prompt": "Match each `ansible-vault` subcommand with its use:",
      "pairs": [
        {
          "left": "`encrypt_string`",
          "right": "Encrypt one value to paste into a plain YAML file"
        },
        {
          "left": "`edit`",
          "right": "Change a secret in an encrypted file"
        },
        {
          "left": "`rekey`",
          "right": "Change the password that protects a file"
        },
        {
          "left": "`view`",
          "right": "Read an encrypted file without writing a plain copy"
        }
      ],
      "explanation": "Rotating the vault password (`rekey`) and rotating a secret (`edit` + a run) are different jobs; Lab 8 does both."
    },
    {
      "type": "match",
      "difficulty": "Easy",
      "core": true,
      "category": "Two kinds of password",
      "assessmentArea": "repo-recall",
      "source": "08-vault-secrets/README.md",
      "prompt": "Match each item of Lab 8 with what it is:",
      "pairs": [
        {
          "left": "`lab-vault-pass`",
          "right": "The key that opens the safe"
        },
        {
          "left": "`change-me-1`",
          "right": "A secret inside the safe"
        },
        {
          "left": "`group_vars/all/vault.yml`",
          "right": "The locked safe, which can go in git"
        },
        {
          "left": "`.vault-pass`",
          "right": "The file that holds the key, which must never go in git"
        }
      ],
      "explanation": "The vault password protects the file. The secrets are what the file contains."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Changing a secret",
      "assessmentArea": "fundamentals",
      "source": "08-vault-secrets/README.md",
      "prompt": "You change a password with `ansible-vault edit`, but do not run the playbook. Which password works on the server?",
      "options": [
        "The new one",
        "Both",
        "The old one",
        "Neither"
      ],
      "correct": 2,
      "explanation": "You changed a file on your computer. The server gets the new value only when the playbook runs."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "no_log",
      "assessmentArea": "fundamentals",
      "source": "08-vault-secrets/README.md",
      "prompt": "What does `no_log: true` do, and what does it cost?",
      "options": [
        "It hides the details of the task, including the reason when it fails",
        "It encrypts the task, which makes it slower",
        "It skips the task, so it must be run by hand",
        "It deletes the log files, so there is no history"
      ],
      "correct": 0,
      "explanation": "A password printed on the screen has leaked. To find the hidden reason, ask for the variable with the `debug` module."
    }
  ]
});
