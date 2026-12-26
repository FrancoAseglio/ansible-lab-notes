(function (Quiz) {
  // Quiz-wide constants. Edit the repo fields if the repo moves or is forked.
  Quiz.questionData = [];
  const CONFIG = {
    repoOwner: 'FrancoAseglio',
    repoName: 'ansible-lab-notes',
    branch: 'main',
    get repoUrl() { return `https://github.com/${this.repoOwner}/${this.repoName}`; },
    /** Turns a repo-relative path (a question's "source") into a GitHub link. */
    sourceUrl(path) { return `${this.repoUrl}/blob/${this.branch}/${path}`; }
  };

  const QUESTION_TYPES = ['tf', 'mcq', 'match', 'command', 'artifact'];
  const DIFFICULTIES = ['Easy', 'Intermediate', 'Advanced'];
  /** Core questions cover only the numbered steps of each lab, not its "Going further" section. */
  const QUESTION_SETS = [
    { id: 'all', label: 'Everything' },
    { id: 'core', label: 'Core: main lab steps only' }
  ];
  const MAX_PAIRS = 6;
  /** Score needed on a full run (every question in the bank) to light the PASS stop. */
  const PASS_PERCENT = 90;

  const TYPE_LABELS = {
    tf: 'True / False',
    mcq: 'Multiple Choice',
    match: 'Match Concepts',
    command: 'CLI Command',
    artifact: 'Full Artifact'
  };

  const ASSESSMENT_AREAS = [
    {
      id: 'fundamentals',
      label: 'Fundamentals',
      description: 'Transferable Ansible concepts and behavior.'
    },
    {
      id: 'artifact-application',
      label: 'Artifact application',
      description: 'Interpreting or writing playbooks, inventories and templates.'
    },
    {
      id: 'repo-recall',
      label: 'Repo recall',
      description: 'Remembering this repository’s names, settings, and procedures.'
    }
  ];

  Object.assign(Quiz, { CONFIG, QUESTION_TYPES, DIFFICULTIES, QUESTION_SETS, MAX_PAIRS, PASS_PERCENT, TYPE_LABELS, ASSESSMENT_AREAS });
})(window.Quiz = window.Quiz || {});
