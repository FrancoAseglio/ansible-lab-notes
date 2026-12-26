# 🧠 Ansible Lab Quiz

An interactive quiz for the labs in this repository: true/false, multiple choice, matching, `ansible` commands, playbook authoring, and a searchable study mode.  
Plain HTML, CSS and JavaScript.  
**No build step or npm install.**

## Run it

Open [`index.html`](index.html) directly in a browser.  
The quiz and its question data use classic JavaScript files, so no local server or package installation is needed.  
It also works on GitHub Pages when published with the repository.

An internet connection is only needed for the Google Fonts; the page falls back to system fonts when offline.

## Topics

The 127 questions are grouped into 13 selectable modules covering all the labs:

1. Ansible fundamentals
2. Inventory and ad-hoc commands (Lab 1)
3. The first playbook (Lab 2)
4. Variables and facts (Lab 3)
5. Templates and handlers (Lab 4)
6. Conditionals, loops and errors (Lab 5)
7. Roles and collections (Lab 6)
8. Deploying the app (Lab 7)
9. Secrets with Ansible Vault (Lab 8)
10. Dynamic inventory (Lab 9)
11. Testing and linting (Lab 10)
12. Security hardening (Lab 11)
13. Terraform and Ansible together (Lab 12)

Every run shows the questions in a new random order, and shuffles the multiple-choice answers and the matching pairs, so you learn the content rather than the positions.

Choose **Browse Question Index** to search and filter the questions by topic or knowledge type.  
Answers and explanations stay hidden until opened.

New to Ansible? Under **Question set**, choose **Core**.  
Those 78 questions cover only the numbered steps of each lab, so you can take them right after it.  
**Everything** also asks about the "Going further" sections.

On the start screen, select the difficulty levels and lab topics to include.  
During an active quiz, use the top-left icon to return home; you'll be asked to confirm before your progress is discarded.

## Add questions

Add a question object to an existing module in `js/questions/`.  
The question data is loaded by the script tags near the end of `index.html`.

| Field | Types | Notes |
|---|---|---|
| `type` | all | `tf`, `mcq`, `match`, `command`, `artifact` |
| `difficulty` | all | `Easy`, `Intermediate`, `Advanced` |
| `core` | all | Optional; `true` when the numbered steps of the lab are enough to answer |
| `assessmentArea` | all | `fundamentals`, `artifact-application`, or `repo-recall` |
| `prompt`, `explanation` | all | Required |
| `source` | all | Optional repository-relative path; shown as a GitHub link in review |
| `correct` | `tf`, `mcq` | Boolean, or the zero-based correct option index |
| `options` | `mcq` | 2–9 answer strings |
| `pairs` | `match` | 2–6 `{ "left", "right" }` pairs |
| `acceptedAnswers`, `canonicalAnswer` | `command` | Accepted command spellings and the displayed canonical answer |
| `checks`, `canonicalAnswer` | `artifact` | 3–12 rubric checks and a complete example playbook or template |

Malformed questions are skipped and listed in a warning on the start screen.  
JavaScript syntax errors appear in the browser console.

## Question-writing notes

- Base questions on the actual lab files and instructions, and set `source` to the relevant repository path.
- Use `fundamentals` for transferable Ansible concepts, `artifact-application` for playbook, inventory and template interpretation or authoring, and `repo-recall` for this repository's names and procedures.
- For commands, include reasonable equivalent spellings in `acceptedAnswers`.
- Explain why an answer is correct; explanations are shown after answering and in the review and study screens.
- Artifact checks are pattern-based, not a parser. Provide a complete model playbook or template, and avoid treating formatting differences as correctness.

## Structure

```text
quiz/
├── index.html
├── README.md
├── css/                    # theme and screen styles
└── js/
    ├── questions/          # bundled question data
    ├── answers/            # renderers for each question type
    ├── data/               # question validation and loading
    └── screens/            # start, quiz, study and results screens
```
