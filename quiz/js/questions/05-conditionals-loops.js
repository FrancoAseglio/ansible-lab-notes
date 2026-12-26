window.Quiz.questionData.push({
  "id": "conditionals-loops",
  "title": "Conditionals, loops and errors",
  "short": "Conditionals & loops",
  "description": "Lab 5: loops over data, when, until/retries, failed_when, block/rescue/always and assert.",
  "questions": [
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "category": "Loops",
      "assessmentArea": "fundamentals",
      "source": "05-conditionals-loops/README.md",
      "prompt": "Why does Lab 5 pass a list straight to `apt` (`name: \"{{ base_packages }}\"`) instead of looping over it?",
      "options": [
        "`apt` cannot be used with `loop`",
        "One apt transaction for the whole list is faster and resolves dependencies together",
        "Loops do not work with lists of strings",
        "To make the task run in check mode"
      ],
      "correct": 1,
      "explanation": "When a module accepts a list, pass the list. Loop when each item needs its own call, for example each user with their own settings."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "category": "Loops",
      "assessmentArea": "artifact-application",
      "source": "05-conditionals-loops/users.yml",
      "prompt": "What does `loop_control: label: \"{{ item.name }}\"` change?",
      "options": [
        "The order of the loop",
        "It skips items without a name",
        "The name of the loop variable",
        "The output line for each item shows only the name instead of the whole dictionary"
      ],
      "correct": 3,
      "explanation": "It only affects output. To rename `item` (for example in nested loops) use `loop_var`."
    },
    {
      "type": "tf",
      "difficulty": "Intermediate",
      "category": "Conditions",
      "assessmentArea": "fundamentals",
      "source": "05-conditionals-loops/README.md",
      "prompt": "When a task has both `loop` and `when`, the condition is evaluated once for each item.",
      "correct": true,
      "explanation": "That is how Lab 5 installs per-group packages: it loops over `group_names`, and `when: item in group_packages` skips the groups that have none."
    },
    {
      "type": "mcq",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Waiting",
      "assessmentArea": "artifact-application",
      "source": "05-conditionals-loops/health.yml",
      "prompt": "What does this task do?",
      "code": "- name: Wait until the API answers\n  ansible.builtin.uri:\n    url: http://localhost:9000/\n  register: api\n  until: api.status == 200\n  retries: 10\n  delay: 2",
      "options": [
        "Waits 20 seconds, then calls the URL once",
        "Calls the URL every 2 seconds forever",
        "Calls the URL 10 times and fails if any call fails",
        "Calls the URL up to 10 more times, 2 seconds apart, until it returns 200, then fails if it never does"
      ],
      "correct": 3,
      "explanation": "`until` retries the task until the condition is true. The recap shows `attempts`. It is how a play waits for a slow service to be ready."
    },
    {
      "type": "mcq",
      "difficulty": "Advanced",
      "category": "Failures",
      "assessmentArea": "artifact-application",
      "source": "05-conditionals-loops/errors.yml",
      "prompt": "`grep` returns 0 if it finds a match, 1 if it finds none, and 2 on an error. Which line makes \"no match\" a normal result but still fails on errors?",
      "options": [
        "`failed_when: result.rc not in [0, 1]`",
        "`changed_when: result.rc == 0`",
        "`failed_when: false`",
        "`ignore_errors: true`"
      ],
      "correct": 0,
      "explanation": "`failed_when` defines failure precisely. `ignore_errors` would also hide the real errors (rc 2)."
    },
    {
      "type": "match",
      "difficulty": "Intermediate",
      "core": true,
      "category": "Blocks",
      "assessmentArea": "fundamentals",
      "source": "05-conditionals-loops/README.md",
      "prompt": "Match each section with when it runs:",
      "pairs": [
        {
          "left": "`block`",
          "right": "The tasks you want to run"
        },
        {
          "left": "`rescue`",
          "right": "Only if a task in the block failed"
        },
        {
          "left": "`always`",
          "right": "Every time, whether the block failed or not"
        }
      ],
      "explanation": "Like try / except / finally. In Lab 5 the rescue installs the package without the pinned version, and the recap shows `rescued=1`."
    },
    {
      "type": "command",
      "difficulty": "Intermediate",
      "category": "Assertions",
      "assessmentArea": "fundamentals",
      "source": "05-conditionals-loops/README.md",
      "prompt": "Write the module name (fully qualified) that fails a play with a clear message when a condition is not true.",
      "placeholder": "ansible.builtin....",
      "acceptedAnswers": [
        "ansible.builtin.assert"
      ],
      "canonicalAnswer": "ansible.builtin.assert",
      "explanation": "`assert` with `that:` and `fail_msg:` turns assumptions into checks. Sessions 10 and 11 build smoke tests and a lockout guard with it."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Loops",
      "assessmentArea": "artifact-application",
      "source": "05-conditionals-loops/README.md",
      "prompt": "In this task, what is `item`?",
      "options": [
        "The number of people in the team",
        "The name of the server",
        "The whole list",
        "The person the loop is on right now"
      ],
      "correct": 3,
      "explanation": "The task runs once for each entry in `team`, and `item` is the current one.",
      "code": "- name: Manage team accounts\n  ansible.builtin.user:\n    name: \"{{ item.name }}\"\n  loop: \"{{ team }}\""
    },
    {
      "type": "tf",
      "difficulty": "Easy",
      "core": true,
      "category": "Conditions",
      "assessmentArea": "fundamentals",
      "source": "05-conditionals-loops/README.md",
      "prompt": "A task that shows `skipping: [app1]` has failed on app1.",
      "correct": false,
      "explanation": "Its `when` condition was false, so it did not need to run there. For example, a task only for the database server is skipped on all the others."
    },
    {
      "type": "mcq",
      "difficulty": "Easy",
      "core": true,
      "category": "Data, not tasks",
      "assessmentArea": "repo-recall",
      "source": "05-conditionals-loops/README.md",
      "prompt": "A new colleague needs an account on every server. With the `users.yml` of Lab 5, what do you change?",
      "options": [
        "Add a new task to `users.yml`",
        "Add an entry to `team` in `group_vars/all.yml`",
        "Create the account by hand, then run the playbook",
        "Add the person to `inventory.ini`"
      ],
      "correct": 1,
      "explanation": "Change the data, not the tasks. The loop does the rest."
    }
  ]
});
