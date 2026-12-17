// Allowed values for lesson data (shared by tests and the UI renderer). See FORMAT.md.
export const STEP_TYPES = ['say', 'show', 'quiz', 'pick', 'build', 'discard', 'claim', 'score', 'game'];
export const INTERACTIVE_TYPES = ['quiz', 'pick', 'build', 'discard', 'claim', 'score'];
export const DIAGRAMS = ['table-seats', 'turn-order', 'wall', 'claim-left', 'hand-anatomy', 'wind-compass'];
export const UI_TARGETS = ['hand', 'discardButton', 'claimBar', 'pungButton', 'chowButton', 'kongButton', 'winButton',
  'passButton', 'wall', 'discardPool', 'meldArea', 'bonusArea', 'hintButton', 'nextButton', 'scoreboard',
  'windIndicator', 'menu', 'lessonProgress'];
export const CLAIM_ACTIONS = ['chow', 'pung', 'kong', 'win', 'pass'];
export const BUILD_GOALS = ['chow', 'pung', 'kong', 'pair', 'set', 'hand'];
export const FROM = ['left', 'across', 'right'];
