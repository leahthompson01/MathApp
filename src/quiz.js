const arithmetic = {
  addition: (a, b) => [`${a} + ${b}`, a + b],
  subtraction: (a, b) => [`${a} − ${b}`, a - b],
  multiplication: (a, b) => [`${a} × ${b}`, a * b],
  division: (a, b) => [`${a * b} ÷ ${b}`, a],
};

export function arithmeticQuestions(operation) {
  const roll = () => 1 + Math.floor(Math.random() * 12);
  return Array.from({ length: 10 }, () => {
    const [expression, rightAnswer] = arithmetic[operation](roll(), roll());
    const offsets = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5];
    const answerChoices = [rightAnswer];
    while (answerChoices.length < 4) {
      const [offset] = offsets.splice(Math.floor(Math.random() * offsets.length), 1);
      answerChoices.push(rightAnswer + offset);
    }
    return {
      question: `What is ${expression}?`,
      rightAnswer,
      answerChoices: answerChoices.sort((a, b) => a - b),
    };
  });
}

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
