// Port direct de updateFieldVisibility (ancien public/js/admin.js)
export function fieldVisibility(type) {
  const isContent = type === 'content';
  const isPoll = type === 'poll';
  const isTrueFalse = type === 'true_false';

  return {
    showBody: isContent,
    showOptions: !isContent,
    showAddOption: !isTrueFalse && !isContent,
    showTiming: !isContent,
    showPoints: !isPoll && !isContent,
    showShuffleAnswers: !isTrueFalse && !isContent,
    showAllowMultiple: !isTrueFalse && !isContent,
    optionsEditable: !isTrueFalse,
    optionsShowCheckbox: !isPoll,
    optionRemovable: (optionsCount) => !isTrueFalse && optionsCount > 2
  };
}
