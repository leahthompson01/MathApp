export function calculusQuestions() {
  return [2, 3, 4, 5, 6].flatMap((coefficient) => [
    calculusQuestion(
      `What is the derivative of ${coefficient}x² at x = 3?`,
      6 * coefficient,
      [2 * coefficient, 3 * coefficient, 9 * coefficient],
    ),
    calculusQuestion(
      `What is the integral of ${coefficient}x from x = 0 to x = 2?`,
      2 * coefficient,
      [coefficient, 3 * coefficient, 4 * coefficient],
    ),
  ]);
}

function calculusQuestion(question, rightAnswer, distractors) {
  return { question, rightAnswer, answerChoices: [...distractors, rightAnswer] };
}

export function gradeQuiz(questions, answers) {
  return questions.reduce((score, { rightAnswer }, index) => score + Number(answers[index] === rightAnswer), 0);
}
